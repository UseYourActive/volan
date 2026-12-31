package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class TaxProposalBATest {

  private static final ZoneId BULGARIA = ZoneId.of("Europe/Sofia");

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_30_APRIL = Instant.parse("2027-04-30T20:59:59Z");

  private static final LocalDate APRIL_30 = LocalDate.of(2027, 4, 30);
  private static final LocalDate JUNE_30 = LocalDate.of(2027, 6, 30);
  private static final LocalDate OCTOBER_31 = LocalDate.of(2027, 10, 31);
  private static final ProposalDO TAX_OF_2027 =
      ProposalDO.of(new PeriodDO(LocalDate.of(2027, 1, 1), OCTOBER_31));

  private static ProposalDO askedAt(final Instant now, final LocalDate from, final int parts) {
    return new TaxProposalBA(Clock.fixed(now, ZoneOffset.UTC), () -> BULGARIA).propose(from, parts);
  }

  @ParameterizedTest
  @ValueSource(strings = {"2027-01-01", "2027-04-30", "2027-05-01", "2027-12-31"})
  void theWholeYearIsPaidUntilTheEndOfAprilForLess(final LocalDate from) {
    assertThat(askedAt(LATE_ON_30_APRIL, from, 1))
        .isEqualTo(TAX_OF_2027.withPayments(List.of(APRIL_30)).withDiscount(APRIL_30, 5));
  }

  @Test
  void fromTheFirstOfMayInBulgariaThereIsNoDiscount() {
    assertThat(askedAt(LATE_ON_30_APRIL.plusSeconds(1), APRIL_30, 1))
        .isEqualTo(TAX_OF_2027.withPayments(List.of(JUNE_30)));
  }

  @Test
  void twoPartsAreDueAtTheEndOfJuneAndOfOctoberAtAnyTime() {
    final ProposalDO expected = TAX_OF_2027.withPayments(List.of(JUNE_30, OCTOBER_31));

    assertThat(askedAt(LATE_ON_30_APRIL, APRIL_30, 2)).isEqualTo(expected);
    assertThat(askedAt(LATE_ON_30_APRIL.plusSeconds(1), APRIL_30, 2)).isEqualTo(expected);
  }

  @Test
  void theDiscountOfAnotherYearHasItsOwnDay() {
    assertThat(askedAt(LATE_ON_30_APRIL, LocalDate.of(2026, 3, 1), 1).payments())
        .containsExactly(LocalDate.of(2026, 6, 30));
    assertThat(askedAt(LATE_ON_30_APRIL.plusSeconds(1), LocalDate.of(2028, 3, 1), 1).payments())
        .containsExactly(LocalDate.of(2028, 4, 30));
  }
}
