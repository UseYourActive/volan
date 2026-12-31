package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.function.Function;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What must be true for every day from 2020 to 2100: all of them are tried, not some. */
class ProposalPropertiesTest {

  @ParameterizedTest
  @ValueSource(ints = {1, 2, 4})
  void anInsuranceFitsTogetherOnEveryDay(final int parts) {
    holdsOnEveryDay(from -> new InsuranceProposalBA().propose(from, parts), parts);
  }

  @ParameterizedTest
  @EnumSource(InspectionResult.class)
  void anInspectionFitsTogetherOnEveryDay(final InspectionResult result) {
    final InspectionProposalBA inspections = new InspectionProposalBA();

    holdsOnEveryDay(from -> inspections.propose(from, result, null), 0);
    holdsOnEveryDay(from -> inspections.propose(from, result, from.getYear()), 0);
  }

  @ParameterizedTest
  @EnumSource(VignetteSort.class)
  void aVignetteFitsTogetherOnEveryDay(final VignetteSort sort) {
    final VignetteProposalBA vignettes = new VignetteProposalBA(new VignettePriceBA());

    holdsOnEveryDay(from -> vignettes.propose(from, sort, null), 0);
  }

  @Test
  void aVignetteForOneDayFitsTogetherOnEveryDayAlsoFromNoon() {
    final VignetteProposalBA vignettes = new VignetteProposalBA(new VignettePriceBA());

    holdsOnEveryDay(from -> vignettes.propose(from, VignetteSort.DAY, LocalTime.NOON), 0);
  }

  @ParameterizedTest
  @ValueSource(strings = {"2019-01-01T00:00:00Z", "2060-05-01T00:00:00Z", "2101-01-01T00:00:00Z"})
  void aTaxFitsTogetherOnEveryDay(final Instant now) {
    final TaxProposalBA taxes =
        new TaxProposalBA(Clock.fixed(now, ZoneOffset.UTC), () -> ZoneId.of("Europe/Sofia"));

    holdsOnEveryDay(from -> taxes.propose(from, 1), 1);
    holdsOnEveryDay(from -> taxes.propose(from, 2), 2);
  }

  private static void holdsOnEveryDay(
      final Function<LocalDate, ProposalDO> propose, final int payments) {
    final var wrong =
        LocalDate.of(2020, 1, 1)
            .datesUntil(LocalDate.of(2101, 1, 1))
            .filter(day -> !fitsTogether(propose.apply(day), payments))
            .toList();

    assertThat(wrong).isEmpty();
  }

  private static boolean fitsTogether(final ProposalDO proposal, final int payments) {
    final PeriodDO period = proposal.period();
    return !period.until().isBefore(period.from())
        && proposal.payments().size() == payments
        && proposal.payments().stream()
            .noneMatch(day -> day.isBefore(period.from()) || day.isAfter(period.until()));
  }
}
