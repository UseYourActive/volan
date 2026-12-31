package com.volan.garage.bm.fill.entity;

import com.volan.commons.error.InvalidFieldException;
import java.time.DateTimeException;
import java.time.LocalDate;

/**
 * Where a fill stands among those of its car. A page continues after a place and not after a fill,
 * so it also does when that fill was changed or deleted meanwhile.
 */
public record FillPlaceDO(LocalDate filledOn, int odometerKm, long position) {

  private static final String SEPARATOR = "_";

  public String asText() {
    return filledOn + SEPARATOR + odometerKm + SEPARATOR + position;
  }

  /**
   * @param text in the form of the contract, or null
   */
  public static FillPlaceDO parse(final String text) {
    if (text == null) {
      return null;
    }
    final String[] parts = text.split(SEPARATOR);
    try {
      return new FillPlaceDO(
          LocalDate.parse(parts[0]), Integer.parseInt(parts[1]), Long.parseLong(parts[2]));
    } catch (final DateTimeException _) {
      throw new InvalidFieldException("after", "must be the nextAfter of a page");
    }
  }
}
