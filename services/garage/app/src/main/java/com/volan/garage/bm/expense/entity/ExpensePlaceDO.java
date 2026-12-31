package com.volan.garage.bm.expense.entity;

import com.volan.commons.error.InvalidFieldException;
import java.time.DateTimeException;
import java.time.LocalDate;

/**
 * Where an expense stands among those of its car: by its day, on the same day by when it was added.
 * A page continues after a place and not after an expense, so it also does when that expense was
 * changed or deleted meanwhile.
 */
public record ExpensePlaceDO(LocalDate spentOn, long position) {

  private static final String SEPARATOR = "_";

  public String asText() {
    return spentOn + SEPARATOR + position;
  }

  /**
   * @param text in the form of the contract, or null
   */
  public static ExpensePlaceDO parse(final String text) {
    if (text == null) {
      return null;
    }
    final String[] parts = text.split(SEPARATOR);
    try {
      return new ExpensePlaceDO(LocalDate.parse(parts[0]), Long.parseLong(parts[1]));
    } catch (final DateTimeException _) {
      throw new InvalidFieldException("after", "must be the nextAfter of a page");
    }
  }
}
