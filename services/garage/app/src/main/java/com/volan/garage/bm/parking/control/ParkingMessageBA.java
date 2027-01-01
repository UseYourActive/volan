package com.volan.garage.bm.parking.control;

import com.volan.garage.bm.parking.entity.ParkingMessageDO;
import com.volan.garage.bm.parking.entity.ParkingMessageMissing;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.regex.Pattern;

/**
 * The text that pays for parking is only the plate. Letters are replaced by those that look the
 * same, never by those that sound the same; what still does not fit is not guessed.
 */
@ApplicationScoped
public class ParkingMessageBA {

  private static final Pattern SPACES_AND_HYPHENS = Pattern.compile("[\\s\\p{Z}\\p{Pd}]");
  private static final Pattern FITS = Pattern.compile("[A-Z0-9]{4,9}");

  private static final String CYRILLIC = "АВЕКМНОРСТУХ";
  private static final String LATIN = "ABEKMHOPCTYX";

  /**
   * @param plate in capitals, as a car keeps it; null when it has none
   */
  public ParkingMessageDO of(final String plate) {
    if (plate == null) {
      return ParkingMessageDO.without(ParkingMessageMissing.NO_PLATE);
    }
    final String text = inLatin(SPACES_AND_HYPHENS.matcher(plate).replaceAll(""));
    return FITS.matcher(text).matches()
        ? ParkingMessageDO.of(text)
        : ParkingMessageDO.without(ParkingMessageMissing.PLATE_DOES_NOT_FIT);
  }

  private static String inLatin(final String plate) {
    final StringBuilder latin = new StringBuilder(plate);
    for (int i = 0; i < latin.length(); i++) {
      final int found = CYRILLIC.indexOf(latin.charAt(i));
      if (found >= 0) {
        latin.setCharAt(i, LATIN.charAt(found));
      }
    }
    return latin.toString();
  }
}
