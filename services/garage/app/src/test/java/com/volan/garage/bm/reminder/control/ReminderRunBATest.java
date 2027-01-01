package com.volan.garage.bm.reminder.control;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.markPart;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.part;
import static com.volan.garage.testing.PaperSteps.taxInParts;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import io.opentelemetry.api.metrics.Meter;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.metrics.InstrumentType;
import io.opentelemetry.sdk.metrics.SdkMeterProvider;
import io.opentelemetry.sdk.metrics.data.AggregationTemporality;
import io.opentelemetry.sdk.metrics.data.DoublePointData;
import io.opentelemetry.sdk.metrics.data.MetricData;
import io.opentelemetry.sdk.metrics.export.MetricExporter;
import io.opentelemetry.sdk.metrics.export.PeriodicMetricReader;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Runs with a stopped clock and a real PostgreSQL. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ReminderRunBATest {

  private static final LocalDate END = LocalDate.of(2027, 3, 31);
  private static final int AT_ONCE = 8;

  @Inject Database database;
  @Inject ReminderRunBA reminders;
  @Inject ReminderChangesBA changes;
  @Inject ReminderStepBA steps;
  @Inject ReminderAccessBA access;
  @Inject CarBF cars;
  @Inject PaperBF papers;
  @Inject Clock clock;
  @Inject Meter meter;
  @Inject ObjectMapper json;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    daysBeforeTheEnd(100);
    car = addedCar("anna", "click-0001");
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  private static Instant noon(final int daysLeft) {
    return END.minusDays(daysLeft).atTime(12, 0).toInstant(ZoneOffset.UTC);
  }

  private static void daysBeforeTheEnd(final int daysLeft) {
    stopTheClockAt(noon(daysLeft));
  }

  private void runWith(final int daysLeft) {
    daysBeforeTheEnd(daysLeft);
    reminders.run();
  }

  private String added(final Map<String, Object> paper) {
    return addPaper(member("anna"), car, UUID.randomUUID().toString(), paper)
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private String inspection() {
    return added(paper("INSPECTION", "2025-04-01", END.toString()));
  }

  private List<Map<String, Object>> told() {
    final List<String> types = database.events(car);
    final List<String> payloads = database.payloads(car);
    return IntStream.range(0, types.size())
        .filter(i -> types.get(i).equals("ReminderDue"))
        .mapToObj(i -> read(payloads.get(i)))
        .toList();
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> read(final String payload) {
    try {
      return json.readValue(payload, Map.class);
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aReminderIsMade30And7And1DaysBeforeTheEndAndOnNoDayBetween() {
    final String paper = inspection();

    runWith(31);
    assertThat(database.steps(paper)).isEmpty();
    runWith(30);
    assertThat(database.steps(paper)).containsExactly(30);
    for (int daysLeft = 29; daysLeft >= 8; daysLeft--) {
      runWith(daysLeft);
    }
    assertThat(database.steps(paper)).containsExactly(30);
    runWith(7);
    assertThat(database.steps(paper)).containsExactly(30, 7);
    for (int daysLeft = 6; daysLeft >= 2; daysLeft--) {
      runWith(daysLeft);
    }
    assertThat(database.steps(paper)).containsExactly(30, 7);
    for (int daysLeft = 1; daysLeft >= -40; daysLeft--) {
      runWith(daysLeft);
    }

    assertThat(database.steps(paper)).containsExactly(30, 7, 1);
    assertThat(told()).extracting(event -> event.get("daysLeft")).containsExactly(30, 7, 1);
  }

  @Test
  void theDayIsTheOneInBulgaria() {
    final String paper = inspection();

    stopTheClockAt(Instant.parse("2027-02-28T21:59:59Z"));
    reminders.run();
    assertThat(database.steps(paper)).isEmpty();
    stopTheClockAt(Instant.parse("2027-02-28T22:00:00Z"));
    reminders.run();

    assertThat(database.steps(paper)).containsExactly(30);
  }

  @Test
  void aPaperAdded5DaysBeforeItsEndGetsOneReminderOfStep7() {
    daysBeforeTheEnd(5);
    final String paper = inspection();

    reminders.run();
    reminders.run();

    assertThat(database.steps(paper)).containsExactly(7);
    final Map<String, Object> event = new HashMap<>(told().getFirst());
    assertThat(event.remove("reminderId"))
        .isEqualTo(database.reminders().getFirst().get("reminder_id").toString());
    // And nothing else: no name and no plate
    assertThat(event)
        .isEqualTo(
            Map.of(
                "ownerId", "anna",
                "carId", car,
                "paperId", paper,
                "kind", "INSPECTION",
                "reason", "END",
                "dueOn", "2027-03-31",
                "validUntil", "2027-03-31",
                "daysLeft", 5));
    assertThat(told()).hasSize(1);
  }

  @Test
  void aStepThatWasSleptThroughIsNotMadeUp() {
    final String paper = inspection();
    runWith(31);

    runWith(6);

    assertThat(database.steps(paper)).containsExactly(7);
    assertThat(told()).hasSize(1);
  }

  @Test
  void runsAtTheSameMomentMakeEachReminderAndItsEventOnce() {
    final List<String> both =
        List.of(inspection(), added(paper("VIGNETTE", "2026-04-01", END.toString())));
    for (final int daysLeft : List.of(30, 7, 1)) {
      daysBeforeTheEnd(daysLeft);
      runAtOnce();
    }

    for (final String paper : both) {
      assertThat(database.steps(paper)).containsExactly(30, 7, 1);
    }
    assertThat(told()).hasSize(6);
    assertThat(reminders.sinceTheLastGoodRun()).isZero();
  }

  private void runAtOnce() {
    final CyclicBarrier start = new CyclicBarrier(AT_ONCE);
    try (ExecutorService copies = Executors.newFixedThreadPool(AT_ONCE)) {
      final List<CompletableFuture<Void>> runs =
          IntStream.range(0, AT_ONCE)
              .mapToObj(
                  _ ->
                      CompletableFuture.runAsync(
                          () -> {
                            await(start);
                            reminders.run();
                          },
                          copies))
              .toList();
      runs.forEach(CompletableFuture::join);
    }
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void theTableItselfRefusesTheSameStepTwice() {
    inspection();
    runWith(30);

    assertThatThrownBy(database::repeatReminders).hasMessageContaining("uq_t_reminder_step");

    assertThat(database.reminders()).hasSize(1);
  }

  @ParameterizedTest
  @ValueSource(ints = {-1, -30})
  void aPaperThatEndedWhileTheComputerSleptGetsTheLastReminder(final int daysLeft) {
    final String paper = inspection();

    runWith(daysLeft);

    assertThat(database.steps(paper)).containsExactly(1);
    assertThat(told()).extracting(event -> event.get("daysLeft")).containsExactly(daysLeft);
  }

  @Test
  void aPaperThatEnded31DaysAgoGetsNone() {
    final String paper = inspection();

    runWith(-31);

    assertThat(database.steps(paper)).isEmpty();
    assertThat(told()).isEmpty();
  }

  @Test
  void anInsuranceIsRemindedOfItsOpenPartAndNotAgainAfterItIsPaid() {
    final LocalDate due = END.minusDays(193);
    final String insurance = added(insuranceInParts(part(due.toString(), false)));

    runWith(200);
    assertThat(told()).hasSize(1);
    assertThat(told().getFirst())
        .containsEntry("reason", "PAYMENT")
        .containsEntry("dueOn", due.toString())
        .containsEntry("validUntil", "2027-03-31")
        .containsEntry("daysLeft", 7);

    markPart(member("anna"), car, insurance, due.toString(), true).statusCode(200);
    for (int daysLeft = 199; daysLeft >= 31; daysLeft--) {
      runWith(daysLeft);
    }

    assertThat(database.steps(insurance)).containsExactly(7);
  }

  @Test
  void aTaxWhosePartsAreAllPaidGetsNoneAndOneWithoutPartsThoseForItsLastDay() {
    final String paid = added(taxInParts(2026, part("2026-10-31", true)));
    final String other = addedCar("anna", "click-0002");
    final String whole =
        addPaper(member("anna"), other, "click-0003", paper("TAX", "2026-01-01", "2026-12-31"))
            .statusCode(201)
            .extract()
            .path("paperId");

    for (int daysLeft = 125; daysLeft >= 80; daysLeft--) {
      runWith(daysLeft);
    }

    assertThat(database.steps(paid)).isEmpty();
    assertThat(database.steps(whole)).containsExactly(30, 7, 1);
  }

  @Test
  void anArchivedCarGetsNoneUntilItIsBroughtBack() {
    final String paper = inspection();
    archive(member("anna"), car).statusCode(200);
    runWith(7);
    assertThat(database.steps(paper)).isEmpty();

    restore(member("anna"), car).statusCode(204);
    reminders.run();

    assertThat(database.steps(paper)).containsExactly(7);
  }

  @Test
  void moreCarsThanOnePageAllGetTheirReminders() {
    database.insertCarsWithAPaper(401, END);

    runWith(7);

    assertThat(database.reminders()).hasSize(401);
    assertThat(reminders.sinceTheLastGoodRun()).isZero();
  }

  /** A run during which something happens after it has read the deadlines. */
  private ReminderRunBA runWhere(final Runnable between) {
    final PaperBF slow =
        new PaperBF(cars, null, null, null, null) {
          @Override
          public List<DeadlineDO> deadlinesOf(final List<CarBE> inUse) {
            final List<DeadlineDO> found = papers.deadlinesOf(inUse);
            between.run();
            return found;
          }
        };
    return new ReminderRunBA(cars, slow, steps, access, changes, clock, meter);
  }

  @Test
  void aPartThatIsPaidDuringTheRunGetsNone() {
    final String insurance = added(insuranceInParts(part("2026-10-01", false)));
    stopTheClockAt(Instant.parse("2026-09-24T12:00:00Z"));
    final ReminderRunBA run =
        runWhere(
            () -> markPart(member("anna"), car, insurance, "2026-10-01", true).statusCode(200));

    run.run();

    assertThat(database.steps(insurance)).isEmpty();
    assertThat(told()).isEmpty();
  }

  @Test
  void aCarThatIsArchivedDuringTheRunGetsNoneAndThatIsNoFault() {
    final String paper = inspection();
    daysBeforeTheEnd(7);
    final ReminderRunBA run = runWhere(() -> archive(member("anna"), car).statusCode(200));
    daysBeforeTheEnd(6);

    try (LogLines log = new LogLines()) {
      run.run();
      assertThat(log.errors()).isEmpty();
    }

    assertThat(database.steps(paper)).isEmpty();
    assertThat(run.sinceTheLastGoodRun()).isZero();
  }

  @Test
  void aPaperThatFailsDoesNotStopTheOthersAndIsMadeLater() {
    final String broken = inspection();
    final String good = added(paper("VIGNETTE", "2026-04-01", END.toString()));

    try (LogLines log = new LogLines()) {
      database.whileNoReminderCanBeMadeFor(broken, () -> runWith(7));
      assertThat(log.errors())
          .containsExactlyInAnyOrder(
              "No reminder could be made for paper " + broken,
              "The run for reminders failed for 1 papers; the next one tries again");
    }

    assertThat(database.steps(good)).containsExactly(7);
    assertThat(database.steps(broken)).isEmpty();
    assertThat(told()).extracting(event -> event.get("paperId")).containsExactly(good);

    reminders.run();
    assertThat(database.steps(broken)).containsExactly(7);
    assertThat(told()).hasSize(2);
  }

  @Test
  void theMeasurementGrowsWhileRunsFailAndIsBackAfterAGoodOne() {
    final String paper = inspection();
    runWith(7);
    final Instant good = noon(7);
    final Measured measured = new Measured();
    try (SdkMeterProvider provider =
        SdkMeterProvider.builder()
            .registerMetricReader(
                PeriodicMetricReader.builder(measured).setInterval(Duration.ofDays(1)).build())
            .build()) {
      final ReminderRunBA run =
          new ReminderRunBA(cars, papers, steps, access, changes, clock, provider.get("test"));
      run.run();
      assertThat(measured.after(run, provider)).isZero();

      // Another step is due, and the database refuses it
      final Instant later = good.plus(Duration.ofDays(6));
      stopTheClockAt(later);
      database.whileNoReminderCanBeMadeFor(paper, run::run);
      assertThat(measured.after(run, provider)).isEqualTo(6 * 86_400.0);
      stopTheClockAt(later.plusSeconds(3_600));
      database.whileNoReminderCanBeMadeFor(paper, run::run);
      assertThat(measured.after(run, provider)).isEqualTo(6 * 86_400.0 + 3_600);

      run.run();
      assertThat(measured.after(run, provider)).isZero();
    }
  }

  @Test
  void aServiceWithoutAnyGoodRunCountsFromItsStart() {
    inspection();
    daysBeforeTheEnd(7);
    final ReminderRunBA run =
        runWhere(
            () -> {
              throw new IllegalStateException("The database is away");
            });
    stopTheClockAt(noon(7).plusSeconds(7_201));

    assertThatThrownBy(run::run).hasMessage("The database is away");

    assertThat(run.sinceTheLastGoodRun()).hasSeconds(7_201);
  }

  /** What would be sent to OpenObserve. */
  private static final class Measured implements MetricExporter {

    private final Map<String, Double> last = new HashMap<>();

    double after(final ReminderRunBA run, final SdkMeterProvider provider) {
      last.clear();
      run.measure();
      assertThat(provider.forceFlush().join(10, TimeUnit.SECONDS).isSuccess()).isTrue();
      return last.get("reminders.run.age");
    }

    @Override
    public CompletableResultCode export(final Collection<MetricData> metrics) {
      for (final MetricData metric : metrics) {
        for (final DoublePointData point : metric.getDoubleGaugeData().getPoints()) {
          last.put(metric.getName(), point.getValue());
        }
      }
      return CompletableResultCode.ofSuccess();
    }

    @Override
    public AggregationTemporality getAggregationTemporality(final InstrumentType type) {
      return AggregationTemporality.CUMULATIVE;
    }

    @Override
    public CompletableResultCode flush() {
      return CompletableResultCode.ofSuccess();
    }

    @Override
    public CompletableResultCode shutdown() {
      return CompletableResultCode.ofSuccess();
    }
  }
}
