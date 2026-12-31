package com.volan.garage.bm.paper.control;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.paper.entity.CurrentPaperDO;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlinesDO;
import com.volan.garage.bm.paper.entity.MissingPapersDO;
import com.volan.garage.bm.paper.entity.PaperKind;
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

/** What ends next, and what a car has no paper of. In UTC the day would change hours too late. */
@ApplicationScoped
public class PaperDeadlinesBA {

  /** The contract garage-v1 names it too. */
  private static final int MOST_PAPERS = 100;

  private final Clock clock;
  private final PapersConfig config;

  public PaperDeadlinesBA(final Clock clock, final PapersConfig config) {
    this.clock = clock;
    this.config = config;
  }

  /**
   * @param cars all in use of one person
   * @param papers the current ones of these cars, in any order
   */
  public DeadlinesDO of(final List<CarBE> cars, final List<CurrentPaperDO> papers) {
    return new DeadlinesDO(soonestFirst(cars, papers), missing(cars, papers));
  }

  private List<DeadlineDO> soonestFirst(final List<CarBE> cars, final List<CurrentPaperDO> papers) {
    final LocalDate today = LocalDate.ofInstant(clock.instant(), config.timeZone());
    final Map<UUID, CarBE> byId =
        cars.stream().collect(Collectors.toMap(CarBE::id, Function.identity()));
    return papers.stream()
        .sorted(Comparator.comparing(CurrentPaperDO::place))
        .limit(MOST_PAPERS)
        .map(paper -> toDeadline(paper, byId.get(paper.carId()), today))
        .toList();
  }

  private static DeadlineDO toDeadline(
      final CurrentPaperDO paper, final CarBE car, final LocalDate today) {
    final LocalDate validUntil = paper.place().validUntil();
    return new DeadlineDO(
        car.id(),
        car.details().name(),
        paper.paperId(),
        paper.kind(),
        validUntil,
        Math.toIntExact(ChronoUnit.DAYS.between(today, validUntil)));
  }

  private static List<MissingPapersDO> missing(
      final List<CarBE> cars, final List<CurrentPaperDO> papers) {
    final Map<UUID, Set<PaperKind>> there =
        papers.stream()
            .collect(
                Collectors.groupingBy(
                    CurrentPaperDO::carId,
                    Collectors.mapping(CurrentPaperDO::kind, Collectors.toSet())));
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
