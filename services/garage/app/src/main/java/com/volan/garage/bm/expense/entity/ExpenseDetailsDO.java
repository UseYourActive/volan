package com.volan.garage.bm.expense.entity;

import java.time.LocalDate;

/**
 * Everything the owner says about an expense and may change. Workshop and note are brought into
 * their one form here, so the same content is equal in whatever way it was typed. Title, workshop
 * and note can say anything, so they never go into the log.
 *
 * @param odometerKm null when it is not known, like every field after it
 */
public record ExpenseDetailsDO(
    ExpenseKind kind,
    LocalDate spentOn,
    int totalCents,
    String title,
    Integer odometerKm,
    String workshop,
    String note) {

  public ExpenseDetailsDO {
    workshop = withoutSpacesAround(workshop);
    note = withoutSpacesAround(note);
  }

  private static String withoutSpacesAround(final String typed) {
    return typed == null || typed.isBlank() ? null : typed.strip();
  }
}
