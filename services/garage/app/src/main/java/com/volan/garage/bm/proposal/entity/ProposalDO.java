package com.volan.garage.bm.proposal.entity;

import java.time.LocalDate;
import java.util.List;

/**
 * What follows from the rules for one paper.
 *
 * @param priceCents null when no official price is known
 * @param payments the days on which the parts are due; empty for a kind without parts
 * @param discountUntil null when it costs the same on every day; so is the percent
 */
public record ProposalDO(
    PeriodDO period,
    Integer priceCents,
    List<LocalDate> payments,
    LocalDate discountUntil,
    Integer discountPercent) {

  public ProposalDO {
    payments = List.copyOf(payments);
  }

  public static ProposalDO of(final PeriodDO period) {
    return new ProposalDO(period, null, List.of(), null, null);
  }

  public ProposalDO withPrice(final Integer cents) {
    return new ProposalDO(period, cents, payments, discountUntil, discountPercent);
  }

  public ProposalDO withPayments(final List<LocalDate> days) {
    return new ProposalDO(period, priceCents, days, discountUntil, discountPercent);
  }

  public ProposalDO withDiscount(final LocalDate until, final int percent) {
    return new ProposalDO(period, priceCents, payments, until, percent);
  }
}
