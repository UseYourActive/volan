package com.volan.garage.bm.make.control;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/** When two names of makes or models mean the same: "Mercedes Benz" is "Mercedes-Benz". */
public final class NameComparisonBA {

  /** Marks on letters, which stand by themselves after the split, all kinds of space and hyphen. */
  private static final Pattern DOES_NOT_COUNT = Pattern.compile("[\\p{M}\\p{Z}\\s\\p{Pd}]");

  private NameComparisonBA() {}

  public static boolean same(final String one, final String other) {
    return comparable(one).equals(comparable(other));
  }

  /** What is left of a name when capitals, marks on letters, spaces and hyphens do not count. */
  public static String comparable(final String name) {
    final String split = Normalizer.normalize(name, Normalizer.Form.NFD);
    return DOES_NOT_COUNT.matcher(split).replaceAll("").toLowerCase(Locale.ROOT);
  }
}
