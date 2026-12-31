package com.volan.garage.bm.proposal.control;

import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import com.volan.garage.bm.proposal.entity.TaxDaysDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;
import java.time.Month;
import java.time.MonthDay;
import java.util.Comparator;
import java.util.List;

/**
 * Until when the tax of a year is paid. New days are one more line; the old ones stay. The sources
 * are in docs/paper-rules.md.
 */
@ApplicationScoped
public class TaxProposalBA {

  /** Nobody looked up since when they hold, so every earlier year gets them too. */
  private static final LocalDate ALWAYS = LocalDate.of(1900, 1, 1);

  private static final List<TaxDaysDO> DAYS =
      List.of(
          new TaxDaysDO(
              ALWAYS,
              List.of(MonthDay.of(Month.JUNE, 30), MonthDay.of(Month.OCTOBER, 31)),
              MonthDay.of(Month.APRIL, 30),
              5));

  private final Clock clock;
  private final ProposalsConfig config;

  public TaxProposalBA(final Clock clock, final ProposalsConfig config) {
    this.clock = clock;
    this.config = config;
  }

  /**
   * @param from any day of the year the tax is for
   * @param parts 1 for the whole year at once
   */
  public ProposalDO propose(final LocalDate from, final int parts) {
    final LocalDate firstDay = from.withDayOfYear(1);
    final TaxDaysDO rule = inForceOn(firstDay);
    final List<LocalDate> ends =
        rule.parts().stream().map(day -> day.atYear(from.getYear())).toList();
    final ProposalDO proposal = ProposalDO.of(new PeriodDO(firstDay, ends.getLast()));
    if (parts > 1) {
      return proposal.withPayments(ends);
    }
    final LocalDate discountUntil = rule.discountUntil().atYear(from.getYear());
    if (LocalDate.ofInstant(clock.instant(), config.timeZone()).isAfter(discountUntil)) {
      return proposal.withPayments(List.of(ends.getFirst()));
    }
    return proposal
        .withPayments(List.of(discountUntil))
        .withDiscount(discountUntil, rule.discountPercent());
  }

  private static TaxDaysDO inForceOn(final LocalDate day) {
    return DAYS.stream()
        .filter(days -> !days.holdsFrom().isAfter(day))
        .max(Comparator.comparing(TaxDaysDO::holdsFrom))
        .orElseThrow();
  }
}
