package com.volan.garage.bm.alert.control;

import com.volan.garage.bm.alert.entity.WakeBE;
import com.volan.garage.bm.phone.boundary.PhoneBF;
import com.volan.garage.bm.phone.entity.PhoneBE;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/** Every change of what waits to be sent, each in one transaction. */
@ApplicationScoped
@Transactional
public class WakeChangesBA {

  /** As long as Google keeps a message for a phone that is off. */
  static final Duration USEFUL_FOR = Duration.ofHours(24);

  /** Longer than a try can take. When the service ends during one, another try follows then. */
  private static final Duration TRY = Duration.ofMinutes(1);

  private static final Logger LOG = Logger.getLogger(WakeChangesBA.class);

  private final WakeAccessBA access;
  private final PhoneMessagesAccessBA choices;
  private final WakePauseBA pauses;
  private final PhoneBF phones;
  private final Clock clock;

  public WakeChangesBA(
      final WakeAccessBA access,
      final PhoneMessagesAccessBA choices,
      final WakePauseBA pauses,
      final PhoneBF phones,
      final Clock clock) {
    this.access = access;
    this.choices = choices;
    this.pauses = pauses;
    this.phones = phones;
    this.clock = clock;
  }

  /** Only together with what the phones are to look at; otherwise one could be there alone. */
  @Transactional(Transactional.TxType.MANDATORY)
  public void noteFor(final String ownerId) {
    if (!choices.wantedBy(ownerId)) {
      return;
    }
    for (final PhoneBE phone : phones.listOf(ownerId)) {
      access.insert(new WakeBE(UUID.randomUUID(), phone.id(), ownerId, 0), clock.instant());
    }
  }

  /** What waits goes with the choice, so that nothing old is sent after switching on again. */
  public void choose(final String personId, final boolean wanted) {
    choices.save(personId, wanted);
    if (!wanted) {
      access.deleteOf(personId);
    }
  }

  public Optional<WakeBE> takeNext() {
    final Instant now = clock.instant();
    return access.takeNext(now, now.plus(TRY));
  }

  /** Google works, so no other message is failing because of it. */
  public void sent(final WakeBE wake) {
    access.delete(wake.id());
    access.forgetFailures();
  }

  public void drop(final WakeBE wake) {
    access.delete(wake.id());
  }

  /** The phone goes only with this address: it may have told a new one meanwhile. */
  public void addressUnknown(final WakeBE wake, final PhoneBE phone) {
    access.delete(wake.id());
    phones.forgetUnreachable(phone);
  }

  public void failed(final WakeBE wake, final Duration atLeast) {
    final Instant now = clock.instant();
    access.postpone(wake.id(), now, now.plus(pauses.after(wake.tries(), atLeast)));
  }

  public void giveUpOld() {
    final int old = access.deleteFromBefore(clock.instant().minus(USEFUL_FOR));
    if (old > 0) {
      LOG.warnf("%d messages for phones were given up after %d hours", old, USEFUL_FOR.toHours());
    }
  }
}
