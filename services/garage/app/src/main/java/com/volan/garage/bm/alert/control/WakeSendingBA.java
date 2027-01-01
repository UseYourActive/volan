package com.volan.garage.bm.alert.control;

import com.volan.garage.bm.alert.entity.WakeBE;
import com.volan.garage.bm.phone.boundary.PhoneBF;
import com.volan.garage.bm.phone.entity.PhoneBE;
import com.volan.garage.integration.google.boundary.GoogleMessagesESI;
import com.volan.garage.integration.google.entity.GoogleAnswerDO;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.metrics.DoubleGauge;
import io.opentelemetry.api.metrics.LongCounter;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.Duration;
import java.util.Optional;
import org.jboss.logging.Logger;

/**
 * Sends what waits, one message after the other and never inside a transaction. A turn ends with
 * the first answer that says Google is away or does not let us in, so while that lasts each copy of
 * the service asks at most once in a turn, however many messages wait.
 */
@ApplicationScoped
public class WakeSendingBA {

  private static final Logger LOG = Logger.getLogger(WakeSendingBA.class);
  private static final AttributeKey<String> ANSWER = AttributeKey.stringKey("answer");

  private final FirebaseSettingsBA settings;
  private final WakeChangesBA changes;
  private final WakeAccessBA access;
  private final PhoneMessagesAccessBA choices;
  private final PhoneBF phones;
  private final GoogleMessagesESI google;
  private final Clock clock;
  private final LongCounter sent;
  private final LongCounter refused;
  private final DoubleGauge lastGood;
  private final DoubleGauge failingAge;

  public WakeSendingBA(
      final FirebaseSettingsBA settings,
      final WakeChangesBA changes,
      final WakeAccessBA access,
      final PhoneMessagesAccessBA choices,
      final PhoneBF phones,
      final GoogleMessagesESI google,
      final Clock clock,
      final Meter meter) {
    this.settings = settings;
    this.changes = changes;
    this.access = access;
    this.choices = choices;
    this.phones = phones;
    this.google = google;
    this.clock = clock;
    this.sent = meter.counterBuilder("alerts.google.sent").build();
    this.refused = meter.counterBuilder("alerts.google.refused").build();
    this.lastGood = meter.gaugeBuilder("alerts.google.last.good").setUnit("s").build();
    this.failingAge = meter.gaugeBuilder("alerts.google.failing.age").setUnit("s").build();
  }

  @Scheduled(every = "5s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  public void sendWaiting() {
    // Also without the settings: what waited when they were taken away says whose phone it is
    changes.giveUpOld();
    if (settings.settings().isEmpty()) {
      return;
    }
    boolean goesOn = true;
    while (goesOn) {
      final Optional<WakeBE> next = changes.takeNext();
      goesOn = next.isPresent() && send(next.get());
    }
  }

  /** An alarm watches this number: it grows from the first failure until a message goes through. */
  @Scheduled(every = "30s")
  public void measure() {
    if (settings.settings().isPresent()) {
      failingAge.set(failingFor().toMillis() / 1000.0);
    }
  }

  Duration failingFor() {
    return access
        .failingSince()
        .map(since -> Duration.between(since, clock.instant()))
        .orElse(Duration.ZERO);
  }

  /**
   * @return false when the others have to wait for the next turn
   */
  private boolean send(final WakeBE wake) {
    // A reminder that was being made while its owner switched off can note a phone after that
    if (!choices.wantedBy(wake.ownerId())) {
      changes.drop(wake);
      return true;
    }
    final Optional<PhoneBE> phone = phones.find(wake.phoneId(), wake.ownerId());
    if (phone.isEmpty()) {
      changes.drop(wake);
      return true;
    }
    final GoogleAnswerDO answer = google.sendLook(phone.get().address());
    measure(answer);
    return switch (answer.answer()) {
      case SENT -> {
        changes.sent(wake);
        LOG.infof("Phone %s was told to look", wake.phoneId());
        yield true;
      }
      case ADDRESS_UNKNOWN -> {
        changes.addressUnknown(wake, phone.get());
        yield true;
      }
      case REFUSED -> {
        changes.failed(wake, answer.waitAtLeast());
        LOG.warnf("Google refused a message for phone %s: %s", wake.phoneId(), answer.detail());
        yield true;
      }
      case NO_ACCESS -> {
        changes.failed(wake, answer.waitAtLeast());
        LOG.errorf("Google does not let us send, look at key and project: %s", answer.detail());
        yield false;
      }
      case AWAY -> {
        changes.failed(wake, answer.waitAtLeast());
        LOG.warnf("Google is away, a later turn tries again: %s", answer.detail());
        yield false;
      }
    };
  }

  private void measure(final GoogleAnswerDO answer) {
    switch (answer.answer()) {
      case SENT -> {
        sent.add(1);
        lastGood.set(clock.instant().getEpochSecond());
      }
      case ADDRESS_UNKNOWN, REFUSED, NO_ACCESS, AWAY ->
          refused.add(1, Attributes.of(ANSWER, answer.answer().name()));
    }
  }
}
