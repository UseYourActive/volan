package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.error.InvalidFieldException;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.Arrays;

/**
 * Values of a query that the generated checks cannot judge. The framework would answer 404 for one
 * that does not fit.
 */
final class QueryValues {

  private QueryValues() {}

  /** Such as February 30, which has the form of a day and is none. */
  static LocalDate toDay(final String field, final String text) {
    try {
      return text == null ? null : LocalDate.parse(text);
    } catch (final DateTimeException _) {
      throw new InvalidFieldException(field, "must be a day of the calendar");
    }
  }

  static <E extends Enum<E>> E toChoice(
      final String field, final String text, final Class<E> choices) {
    if (text == null) {
      return null;
    }
    return Arrays.stream(choices.getEnumConstants())
        .filter(choice -> choice.name().equals(text))
        .findFirst()
        .orElseThrow(
            () ->
                new InvalidFieldException(
                    field, "must be one of " + Arrays.toString(choices.getEnumConstants())));
  }
}
