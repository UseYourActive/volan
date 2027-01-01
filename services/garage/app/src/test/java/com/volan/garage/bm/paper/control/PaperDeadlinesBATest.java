package com.volan.garage.bm.paper.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.paper.entity.CurrentPaperDO;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlinesDO;
import com.volan.garage.bm.paper.entity.MissingPapersDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PaperDeadlinesBATest {

  private static final Instant NOON = Instant.parse("2026-12-31T10:00:00Z");
  private static final CarBE CAR = car("Family car");

  private static CarBE car(final String name) {
    return new CarBE(
        UUID.randomUUID(),
        "anna",
        new CarDetailsDO(name, null, null, null, null, null, null, null),
        NOON,
        null);
  }

  private static CurrentPaperDO paper(
      final CarBE car, final PaperKind kind, final String until, final long position) {
    return new CurrentPaperDO(
        car.id(), UUID.randomUUID(), kind, new PaperPlaceDO(LocalDate.parse(until), position));
  }

  private static DeadlinesDO at(
      final Instant now, final List<CarBE> cars, final List<CurrentPaperDO> papers) {
    return new PaperDeadlinesBA(Clock.fixed(now, ZoneOffset.UTC), () -> ZoneId.of("Europe/Sofia"))
        .of(cars, papers);
  }

  @ParameterizedTest
  @CsvSource({
    // The day changes at midnight in Bulgaria, in winter two hours before UTC
    "2026-12-31T21:59:59Z, 2026-12-31, 0",
    "2026-12-31T22:00:00Z, 2026-12-31, -1",
    "2026-12-31T22:00:00Z, 2027-01-01, 0",
    // Summer time begins on 28 March 2027: that day has 23 hours and is still one day
    "2027-03-27T21:59:59Z, 2027-03-29, 2",
    "2027-03-27T22:00:00Z, 2027-03-29, 1",
    "2027-03-28T20:59:59Z, 2027-03-29, 1",
    "2027-03-28T21:00:00Z, 2027-03-29, 0",
    // It ends on 31 October 2027: that day has 25 hours
    "2027-10-30T20:59:59Z, 2027-11-01, 2",
    "2027-10-30T21:00:00Z, 2027-11-01, 1",
    "2027-10-31T21:59:59Z, 2027-11-01, 1",
    "2027-10-31T22:00:00Z, 2027-11-01, 0",
    // The longest a paper can end before or after today
    "2026-12-31T10:00:00Z, 1900-01-01, -46385",
    "2026-12-31T10:00:00Z, 9999-12-31, 2912078"
  })
  void theDaysLeftFollowTheCalendarInBulgaria(
      final Instant now, final String until, final int daysLeft) {
    final DeadlinesDO found =
        at(now, List.of(CAR), List.of(paper(CAR, PaperKind.INSURANCE, until, 1)));

    assertThat(found.papers()).extracting(DeadlineDO::daysLeft).containsExactly(daysLeft);
  }

  @Test
  void onTheSameDayTheOneAddedFirstIsFirst() {
    final CurrentPaperDO later = paper(CAR, PaperKind.TAX, "2027-01-02", 1);
    final CurrentPaperDO second = paper(CAR, PaperKind.VIGNETTE, "2027-01-01", 3);
    final CurrentPaperDO first = paper(CAR, PaperKind.INSURANCE, "2027-01-01", 2);

    assertThat(at(NOON, List.of(CAR), List.of(later, second, first)).papers())
        .extracting(DeadlineDO::paperId)
        .containsExactly(first.paperId(), second.paperId(), later.paperId());
  }

  @Test
  void aHundredPapersAreTheMostAndTheyAreThoseThatEndSoonest() {
    final List<CarBE> cars = LongStream.rangeClosed(1, 101).mapToObj(i -> car("Car " + i)).toList();
    final List<CurrentPaperDO> papers =
        LongStream.rangeClosed(1, 101)
            .mapToObj(
                i ->
                    paper(
                        cars.get((int) i - 1),
                        PaperKind.TAX,
                        LocalDate.of(2027, 12, 31).minusDays(i).toString(),
                        i))
            .toList();

    final DeadlinesDO all = at(NOON, cars, papers);
    assertThat(all.papers()).hasSize(100);
    assertThat(all.papers().getFirst().paperId()).isEqualTo(papers.getLast().paperId());
    assertThat(all.papers()).extracting(DeadlineDO::carName).doesNotContain("Car 1");
    // The paper that found no place is there all the same
    assertThat(all.cars()).hasSize(101).allMatch(car -> !car.missing().contains(PaperKind.TAX));
    assertThat(at(NOON, cars, papers.subList(1, 101)).papers()).hasSize(100);
  }

  @Test
  void eachCarNamesTheKindsWithoutAnyPaper() {
    final CarBE complete = car("Complete");
    final CarBE empty = car("Empty");
    final List<CurrentPaperDO> papers =
        List.of(
            paper(complete, PaperKind.TAX, "2027-01-01", 1),
            paper(complete, PaperKind.VIGNETTE, "2027-01-01", 2),
            paper(complete, PaperKind.INSPECTION, "2027-01-01", 3),
            // Ended is not missing
            paper(complete, PaperKind.INSURANCE, "2020-01-01", 4),
            paper(CAR, PaperKind.INSPECTION, "2027-01-01", 5));

    assertThat(at(NOON, List.of(complete, CAR, empty), papers).cars())
        .containsExactly(
            new MissingPapersDO(complete.id(), "Complete", List.of()),
            new MissingPapersDO(
                CAR.id(),
                "Family car",
                List.of(PaperKind.INSURANCE, PaperKind.VIGNETTE, PaperKind.TAX)),
            new MissingPapersDO(empty.id(), "Empty", List.of(PaperKind.values())));
  }
}
