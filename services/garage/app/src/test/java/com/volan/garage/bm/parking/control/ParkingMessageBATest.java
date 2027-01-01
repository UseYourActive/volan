package com.volan.garage.bm.parking.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.parking.entity.ParkingMessageDO;
import com.volan.garage.bm.parking.entity.ParkingMessageMissing;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class ParkingMessageBATest {

  private static final ParkingMessageDO DOES_NOT_FIT =
      new ParkingMessageDO(null, ParkingMessageMissing.PLATE_DOES_NOT_FIT);

  /** The plate goes through the car, which makes the capitals. */
  private static ParkingMessageDO messageFor(final String typed) {
    final var car = new CarDetailsDO("Family car", typed, null, null, null, null, null, null);
    return new ParkingMessageBA().of(car.plate());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "CA 1234 AB",
        "CA-1234-AB",
        "CA1234AB",
        // Cyrillic letters
        "са1234ав",
        "СА 1234 АВ",
        // A space that does not break, a tab, a narrow space, and a hyphen that does not break
        "CA\u00a01234\tAB",
        "CA\u202f1234\u2011AB",
        "CA\u20131234 - AB"
      })
  void thePlateIsTheMessageInWhateverWayItWasTyped(final String typed) {
    assertThat(messageFor(typed)).isEqualTo(new ParkingMessageDO("CA1234AB", null));
  }

  /** The names of the letters, because each pair looks the same. */
  @ParameterizedTest
  @CsvSource({
    "CYRILLIC CAPITAL LETTER A, LATIN CAPITAL LETTER A",
    "CYRILLIC CAPITAL LETTER VE, LATIN CAPITAL LETTER B",
    "CYRILLIC CAPITAL LETTER IE, LATIN CAPITAL LETTER E",
    "CYRILLIC CAPITAL LETTER KA, LATIN CAPITAL LETTER K",
    "CYRILLIC CAPITAL LETTER EM, LATIN CAPITAL LETTER M",
    "CYRILLIC CAPITAL LETTER EN, LATIN CAPITAL LETTER H",
    "CYRILLIC CAPITAL LETTER O, LATIN CAPITAL LETTER O",
    "CYRILLIC CAPITAL LETTER ER, LATIN CAPITAL LETTER P",
    "CYRILLIC CAPITAL LETTER ES, LATIN CAPITAL LETTER C",
    "CYRILLIC CAPITAL LETTER TE, LATIN CAPITAL LETTER T",
    "CYRILLIC CAPITAL LETTER U, LATIN CAPITAL LETTER Y",
    "CYRILLIC CAPITAL LETTER HA, LATIN CAPITAL LETTER X"
  })
  void eachOfTheTwelveLettersBecomesTheOneThatLooksTheSame(
      final String cyrillic, final String latin) {
    final String typed = Character.toString(Character.codePointOf(cyrillic));
    final String sent = Character.toString(Character.codePointOf(latin));

    assertThat(messageFor(typed + "123")).isEqualTo(new ParkingMessageDO(sent + "123", null));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   "})
  void withoutAPlateThereIsNone(final String typed) {
    assertThat(messageFor(typed))
        .isEqualTo(new ParkingMessageDO(null, ParkingMessageMissing.NO_PLATE));
  }

  @ParameterizedTest
  @ValueSource(strings = {"A123", "AB1234567", "A-1 2-3"})
  void fourToNineLettersAndDigitsFit(final String typed) {
    assertThat(messageFor(typed).missing()).isNull();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "A12",
        "AB12345678",
        "---",
        // Letters that look like no Latin one, also when they sound like one
        "СА 1234 Ж",
        "СА 1234 ВИ",
        "CÄ1234AB",
        "CA1234A!",
        // Digits, but not 0 to 9
        "CA\u0661\u0662\u0663\u0664AB"
      })
  void whatDoesNotFitIsNotGuessed(final String typed) {
    assertThat(messageFor(typed)).isEqualTo(DOES_NOT_FIT);
  }

  @Test
  void aLetterThatOnlySoundsTheSameIsNotReplaced() {
    // The Latin V stays: it is never made from or into the Cyrillic one
    assertThat(messageFor("CV 1234 PR")).isEqualTo(new ParkingMessageDO("CV1234PR", null));
  }
}
