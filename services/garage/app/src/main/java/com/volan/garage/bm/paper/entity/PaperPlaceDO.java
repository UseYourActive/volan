package com.volan.garage.bm.paper.entity;

import com.volan.commons.error.InvalidFieldException;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.Comparator;

/**
 * Where a paper stands among those of its car: by its end, on the same day by when it was added. A
 * page continues after a place and not after a paper, so it also does when that paper was changed
 * or deleted meanwhile.
 */
public record PaperPlaceDO(LocalDate validUntil, long position)
    implements Comparable<PaperPlaceDO> {

  private static final String SEPARATOR = "_";
  private static final Comparator<PaperPlaceDO> BY_END =
      Comparator.comparing(PaperPlaceDO::validUntil).thenComparingLong(PaperPlaceDO::position);

  @Override
  public int compareTo(final PaperPlaceDO other) {
    return BY_END.compare(this, other);
  }

  public String asText() {
    return validUntil + SEPARATOR + position;
  }

  /**
   * @param text in the form of the contract, or null
   */
  public static PaperPlaceDO parse(final String text) {
    if (text == null) {
      return null;
    }
    final String[] parts = text.split(SEPARATOR);
    try {
      return new PaperPlaceDO(LocalDate.parse(parts[0]), Long.parseLong(parts[1]));
    } catch (final DateTimeException _) {
      throw new InvalidFieldException("after", "must be the nextAfter of a page");
    }
  }
}
