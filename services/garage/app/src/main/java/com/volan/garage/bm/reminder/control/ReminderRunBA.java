package com.volan.garage.bm.reminder.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarPageDO;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.reminder.entity.ReminderBE;
import io.opentelemetry.api.metrics.DoubleGauge;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jboss.logging.Logger;

/**
 * Makes the reminders, at the start and then every hour. Each copy of the service does it: the lock
 * of the car puts them in a row, and the unique key of the table refuses what is there already.
 */
@ApplicationScoped
public class ReminderRunBA {

  private static final Logger LOG = Logger.getLogger(ReminderRunBA.class);
  private static final int CARS_AT_ONCE = 200;

  private final CarBF cars;
  private final PaperBF papers;
  private final ReminderStepBA steps;
  private final ReminderAccessBA access;
  private final ReminderChangesBA changes;
  private final Clock clock;
  private final DoubleGauge age;

  /** At first the moment of the start, so that a service whose runs all fail is noticed too. */
  private volatile Instant lastGoodRun;

  public ReminderRunBA(
      final CarBF cars,
      final PaperBF papers,
      final ReminderStepBA steps,
      final ReminderAccessBA access,
      final ReminderChangesBA changes,
      final Clock clock,
      final Meter meter) {
    this.cars = cars;
    this.papers = papers;
    this.steps = steps;
    this.access = access;
    this.changes = changes;
    this.clock = clock;
    this.age = meter.gaugeBuilder("reminders.run.age").setUnit("s").build();
    this.lastGoodRun = clock.instant();
  }

  /** One paper, with the car that leads to it. */
  private record Paper(UUID paperId, UUID carId) {}

  /** One step of one deadline, as the unique key of the table has it. */
  private record Step(UUID paperId, PaperDeadlineDO deadline, int step) {
    private static Step of(final ReminderBE made) {
      return new Step(made.paperId(), made.deadline(), made.step());
    }
  }

  @Scheduled(every = "1h", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  public void run() {
    final Instant begin = clock.instant();
    int failed = 0;
    Long after = null;
    do {
      final CarPageDO page = cars.listInUseOfEverybody(after, CARS_AT_ONCE);
      failed += makeFor(page.cars());
      after = page.nextAfter();
    } while (after != null);
    if (failed == 0) {
      lastGoodRun = begin;
    } else {
      LOG.errorf("The run for reminders failed for %d papers; the next one tries again", failed);
    }
  }

  /** An alarm watches this number: it grows when no run goes well, whatever the reason is. */
  @Scheduled(every = "30s")
  public void measure() {
    age.set(sinceTheLastGoodRun().toMillis() / 1000.0);
  }

  Duration sinceTheLastGoodRun() {
    return Duration.between(lastGoodRun, clock.instant());
  }

  /**
   * @return for how many papers it failed
   */
  private int makeFor(final List<CarBE> page) {
    final Map<UUID, String> owners =
        page.stream().collect(Collectors.toMap(CarBE::id, CarBE::ownerId));
    return (int)
        withSomethingToMake(papers.deadlinesOf(page)).stream()
            .filter(paper -> !make(paper, owners.get(paper.carId())))
            .count();
  }

  /** It only saves work, so that an hour without anything new needs no lock. */
  private Set<Paper> withSomethingToMake(final List<DeadlineDO> deadlines) {
    final Map<Step, Paper> due =
        deadlines.stream()
            .filter(found -> steps.stepFor(found.daysLeft()).isPresent())
            .collect(
                Collectors.toMap(
                    found ->
                        new Step(
                            found.paperId(),
                            found.deadline(),
                            steps.stepFor(found.daysLeft()).getAsInt()),
                    found -> new Paper(found.paperId(), found.carId())));
    final Set<UUID> paperIds = due.keySet().stream().map(Step::paperId).collect(Collectors.toSet());
    access.findOf(paperIds).stream().map(Step::of).forEach(due::remove);
    return Set.copyOf(due.values());
  }

  /**
   * In a transaction of its own, so one fault does not take the reminders of others along.
   *
   * @return false when it failed
   */
  private boolean make(final Paper paper, final String ownerId) {
    try {
      changes.make(paper.paperId(), paper.carId(), ownerId);
      return true;
    } catch (final BusinessException e) {
      LOG.infof("Paper %s needs no reminder any more: %s", paper.paperId(), e.code().name());
      return true;
    } catch (final RuntimeException e) {
      LOG.errorf(e, "No reminder could be made for paper %s", paper.paperId());
      return false;
    }
  }
}
