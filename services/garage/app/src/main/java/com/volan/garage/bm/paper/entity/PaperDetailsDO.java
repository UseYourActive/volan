package com.volan.garage.bm.paper.entity;

import java.time.LocalDate;
import java.util.List;

/**
 * Everything the owner says about a paper and may change, except the kind. What was typed is
 * brought into its one form here, so the same content is equal in whatever way it was typed.
 *
 * @param validUntil the last day it is good, for tax the last day to pay
 * @param priceCents null when it is not known
 * @param note null when there is none; it can say anything, so it never goes into the log
 * @param insurance null when nothing is known, and for every other kind; so are the three after it
 */
public record PaperDetailsDO(
    PaperKind kind,
    LocalDate validFrom,
    LocalDate validUntil,
    Integer priceCents,
    String note,
    InsuranceDO insurance,
    InspectionDO inspection,
    VignetteDO vignette,
    TaxDO tax) {

  public PaperDetailsDO {
    note = withoutSpacesAround(note);
    // Only for its own kind: with another one it is a mistake, which has to be seen.
    if (kind == PaperKind.INSURANCE && insurance != null && insurance.saysNothing()) {
      insurance = null;
    }
  }

  /** The parts it is paid in, sorted by their day; empty when nobody says them. */
  public List<PaymentDO> payments() {
    if (insurance != null) {
      return insurance.payments();
    }
    return tax == null ? List.of() : tax.payments();
  }

  /** What the owner typed, in its one form: nothing but spaces is the same as nothing. */
  static String withoutSpacesAround(final String typed) {
    return typed == null || typed.isBlank() ? null : typed.strip();
  }
}
