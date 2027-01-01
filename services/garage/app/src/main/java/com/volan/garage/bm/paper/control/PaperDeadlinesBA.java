package com.volan.garage.bm.paper.control;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlineReason;
import com.volan.garage.bm.paper.entity.DeadlinesDO;
import com.volan.garage.bm.paper.entity.MissingPapersDO;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPartsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The one place that knows the deadlines of a paper ({@link #ofPaper}). From them it makes what
 * ends next, and says what a car has no paper of. In UTC the day would change hours too late.
 */
@ApplicationScoped
public class PaperDeadlinesBA {

  /** The contract garage-v1 names it too. */
  private static final int MOST_DEADLINES = 100;

  private static final Comparator<DeadlineDO> SOONEST_FIRST =
      Comparator.comparing((DeadlineDO found) -> found.deadline().dueOn())
          .thenComparing(found -> found.place().position())
          .thenComparing(found -> found.deadline().reason());

  private final Clock clock;
  private final PapersConfig config;

  public PaperDeadlinesBA(final Clock clock, final PapersConfig config) {
    this.clock = clock;
    this.config = config;
  }

  /**
   * The parts that are not paid, also of a paper that is history: a new tax does not pay the old
   * one. And the end of a current paper, except of a tax with parts, which is paid with them.
   *
   * @return in no particular order, empty when there is nothing to do
   */
  public static List<PaperDeadlineDO> ofPaper(final PaperPartsDO paper) {
    final Stream<PaperDeadlineDO> parts =
        paper.payments().stream()
            .filter(part -> !part.paid())
            .map(part -> new PaperDeadlineDO(part.dueOn(), DeadlineReason.PAYMENT));
    final boolean paidInParts = paper.kind() == PaperKind.TAX && !paper.payments().isEmpty();
    final Stream<PaperDeadlineDO> end =
        paper.current() && !paidInParts
            ? Stream.of(new PaperDeadlineDO(paper.place().validUntil(), DeadlineReason.END))
            : Stream.empty();
    return Stream.concat(parts, end).toList();
  }

  /**
   * @param cars all in use of one person
   * @param papers of these cars all that are current or have a part that is not paid, in any order
   */
  public DeadlinesDO of(final List<CarBE> cars, final List<PaperPartsDO> papers) {
    return new DeadlinesDO(
        soonestFirst(cars, papers).stream().limit(MOST_DEADLINES).toList(), missing(cars, papers));
  }

  /**
   * Every deadline, however many there are.
   *
   * @param cars those of the papers, also of several people
   * @param papers as in {@link #of}
   */
  public List<DeadlineDO> soonestFirst(final List<CarBE> cars, final List<PaperPartsDO> papers) {
    final LocalDate today = LocalDate.ofInstant(clock.instant(), config.timeZone());
    final Map<UUID, CarBE> byId =
        cars.stream().collect(Collectors.toMap(CarBE::id, Function.identity()));
    return papers.stream()
        .flatMap(
            paper ->
                ofPaper(paper).stream()
                    .map(found -> toDeadline(paper, found, byId.get(paper.carId()), today)))
        .sorted(SOONEST_FIRST)
        .toList();
  }

  private static DeadlineDO toDeadline(
      final PaperPartsDO paper,
      final PaperDeadlineDO deadline,
      final CarBE car,
      final LocalDate today) {
    return new DeadlineDO(
        car.id(),
        car.details().name(),
        paper.paperId(),
        paper.kind(),
        paper.place(),
        deadline,
        Math.toIntExact(ChronoUnit.DAYS.between(today, deadline.dueOn())));
  }

  private static List<MissingPapersDO> missing(
      final List<CarBE> cars, final List<PaperPartsDO> papers) {
    final Map<UUID, Set<PaperKind>> there =
        papers.stream()
            .collect(
                Collectors.groupingBy(
                    PaperPartsDO::carId,
                    Collectors.mapping(PaperPartsDO::kind, Collectors.toSet())));
    return cars.stream()
        .map(car -> withoutThose(car, there.getOrDefault(car.id(), Set.of())))
        .toList();
  }

  private static MissingPapersDO withoutThose(final CarBE car, final Set<PaperKind> there) {
    final Set<PaperKind> missing = EnumSet.allOf(PaperKind.class);
    missing.removeAll(there);
    return new MissingPapersDO(car.id(), car.details().name(), List.copyOf(missing));
  }
}
