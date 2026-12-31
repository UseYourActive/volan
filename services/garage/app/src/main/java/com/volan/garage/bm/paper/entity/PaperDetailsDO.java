package com.volan.garage.bm.paper.entity;

import java.time.LocalDate;

/**
 * Everything the owner says about a paper and may change. The note is brought into its one form
 * here, so the same content is equal in whatever way it was typed.
 *
 * @param validUntil the last day it is good, for tax the last day to pay
 * @param priceCents null when it is not known
 * @param note null when there is none; it can say anything, so it never goes into the log
 */
public record PaperDetailsDO(
    PaperKind kind, LocalDate validFrom, LocalDate validUntil, Integer priceCents, String note) {

  public PaperDetailsDO {
    note = note == null || note.isBlank() ? null : note.strip();
  }
}
