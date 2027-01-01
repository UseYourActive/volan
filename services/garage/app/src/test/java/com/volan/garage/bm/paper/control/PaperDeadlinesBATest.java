package com.volan.garage.bm.paper.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlineReason;
import com.volan.garage.bm.paper.entity.DeadlinesDO;
import com.volan.garage.bm.paper.entity.MissingPapersDO;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPartsDO;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.PaymentDO;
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
import org.junit.jupiter.params.provider.EnumSource;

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

  private static PaperPartsDO paper(
      final CarBE car, final PaperKind kind, final String until, final long position) {
    return new PaperPartsDO(
        car.id(),
        UUID.randomUUID(),
        kind,
        new PaperPlaceDO(LocalDate.parse(until), position),
        true,
        List.of());
  }

  private static final LocalDate LAST_DAY = LocalDate.of(2027, 3, 31);
  private static final PaymentDO PAID = new PaymentDO(LocalDate.of(2026, 4, 1), true);
  private static final PaymentDO OPEN = new PaymentDO(LocalDate.of(2026, 10, 1), false);
  private static final PaymentDO OPEN_LATER = new PaymentDO(LocalDate.of(2027, 1, 1), false);
  private static final PaperDeadlineDO END = new PaperDeadlineDO(LAST_DAY, DeadlineReason.END);

  private static List<PaperDeadlineDO> deadlinesOf(
      final PaperKind kind, final boolean current, final PaymentDO... payments) {
    return PaperDeadlinesBA.ofPaper(
        new PaperPartsDO(
            CAR.id(),
            UUID.randomUUID(),
            kind,
            new PaperPlaceDO(LAST_DAY, 1),
            current,
            List.of(payments)));
  }

  private static PaperDeadlineDO due(final PaymentDO payment) {
    return new PaperDeadlineDO(payment.dueOn(), DeadlineReason.PAYMENT);
  }

  @ParameterizedTest
  @EnumSource
  void withoutPartsOnlyTheEndOfACurrentPaperCounts(final PaperKind kind) {
    assertThat(deadlinesOf(kind, true)).containsExactly(END);
    assertThat(deadlinesOf(kind, false)).isEmpty();
  }

  @Test
  void anInsuranceHasItsEndAndEachPartThatIsNotPaid() {
    assertThat(deadlinesOf(PaperKind.INSURANCE, true, PAID, OPEN, OPEN_LATER))
        .containsExactlyInAnyOrder(due(OPEN), due(OPEN_LATER), END);
    assertThat(deadlinesOf(PaperKind.INSURANCE, true, PAID)).containsExactly(END);
  }

  @Test
  void aTaxWithPartsHasOnlyThoseThatAreNotPaid() {
    assertThat(deadlinesOf(PaperKind.TAX, true, OPEN, OPEN_LATER))
        .containsExactlyInAnyOrder(due(OPEN), due(OPEN_LATER));
    assertThat(deadlinesOf(PaperKind.TAX, true, PAID, OPEN)).containsExactly(due(OPEN));
    assertThat(deadlinesOf(PaperKind.TAX, true, PAID)).isEmpty();
  }

  @ParameterizedTest
  @EnumSource(names = {"INSURANCE", "TAX"})
  void aPartThatIsNotPaidCountsAlsoWhenThePaperIsHistory(final PaperKind kind) {
    assertThat(deadlinesOf(kind, false, PAID, OPEN)).containsExactly(due(OPEN));
    assertThat(deadlinesOf(kind, false, PAID)).isEmpty();
  }

  @Test
  void onTheSameDayAPartComesBeforeTheEndOfItsPaper() {
    final PaperPartsDO paper =
        new PaperPartsDO(
            CAR.id(),
            UUID.randomUUID(),
            PaperKind.INSURANCE,
            new PaperPlaceDO(LAST_DAY, 1),
            true,
            List.of(new PaymentDO(LAST_DAY, false)));

    assertThat(at(NOON, List.of(CAR), List.of(paper)).papers())
        .extracting(found -> found.deadline().reason())
        .containsExactly(DeadlineReason.PAYMENT, DeadlineReason.END);
  }

  @Test
  void aTaxWhosePartsAreAllPaidIsNotMissing() {
    final PaperPartsDO paper =
        new PaperPartsDO(
            CAR.id(),
            UUID.randomUUID(),
            PaperKind.TAX,
            new PaperPlaceDO(LAST_DAY, 1),
            true,
            List.of(PAID));

    final DeadlinesDO found = at(NOON, List.of(CAR), List.of(paper));
    assertThat(found.papers()).isEmpty();
    assertThat(found.cars().getFirst().missing()).doesNotContain(PaperKind.TAX);
  }

  private static DeadlinesDO at(
      final Instant now, final List<CarBE> cars, final List<PaperPartsDO> papers) {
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
    final PaperPartsDO later = paper(CAR, PaperKind.TAX, "2027-01-02", 1);
    final PaperPartsDO second = paper(CAR, PaperKind.VIGNETTE, "2027-01-01", 3);
    final PaperPartsDO first = paper(CAR, PaperKind.INSURANCE, "2027-01-01", 2);

    assertThat(at(NOON, List.of(CAR), List.of(later, second, first)).papers())
        .extracting(DeadlineDO::paperId)
        .containsExactly(first.paperId(), second.paperId(), later.paperId());
  }

  @Test
  void aHundredPapersAreTheMostAndTheyAreThoseThatEndSoonest() {
    final List<CarBE> cars = LongStream.rangeClosed(1, 101).mapToObj(i -> car("Car " + i)).toList();
    final List<PaperPartsDO> papers =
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
    final List<PaperPartsDO> papers =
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
