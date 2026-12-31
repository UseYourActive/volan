package com.volan.garage.bm.parking.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingHoursDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import com.volan.garage.bm.parking.entity.ParkingZoneKind;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * The file of the cities as it is delivered. That a zone should be checked again is no fault here,
 * or every build would stop on that day.
 */
class ParkingCitiesBATest {

  private final ParkingCitiesBA cities = new ParkingCitiesBA(new ParkingFileBA(), () -> 180);

  private List<ParkingZoneDO> zones() {
    return cities.list().stream().flatMap(city -> city.zones().stream()).toList();
  }

  @Test
  void eachCityIsThereOnceSortedByKeyAndHasZones() {
    assertThat(cities.list())
        .extracting(ParkingCityDO::key)
        .isNotEmpty()
        .isSorted()
        .doesNotHaveDuplicates()
        .allMatch(key -> key.matches("[a-z]+(-[a-z]+)*"));
    assertThat(cities.list())
        .allSatisfy(
            city -> {
              assertThat(city.nameBg()).isNotBlank();
              assertThat(city.nameEn()).isNotBlank();
              assertThat(city.zones()).isNotEmpty();
            });
  }

  @Test
  void eachNumberHasFourDigitsAndBelongsToOneZone() {
    assertThat(zones())
        .extracting(ParkingZoneDO::number)
        .doesNotHaveDuplicates()
        .allMatch(number -> number.matches("[0-9]{4}"));
  }

  @Test
  void eachPriceAndEachTimeIsAboveZero() {
    assertThat(zones())
        .allSatisfy(
            zone -> {
              assertThat(zone.priceCents()).isPositive();
              assertThat(zone.minutesPerMessage()).isPositive();
              if (zone.mostMinutes() != null) {
                assertThat(zone.mostMinutes()).isGreaterThanOrEqualTo(zone.minutesPerMessage());
              }
            });
  }

  @Test
  void eachZoneOpensBeforeItClosesAndSaysEachDayOnceInASeason() {
    assertThat(zones())
        .allSatisfy(
            zone -> {
              assertThat(zone.hours()).isNotEmpty();
              assertThat(zone.hours())
                  .allSatisfy(
                      hours -> {
                        assertThat(hours.days()).isNotEmpty();
                        assertThat(hours.opensAt()).isBefore(hours.closesAt());
                      });
              assertThat(zone.hours().stream().flatMap(ParkingCitiesBATest::daysWithSeason))
                  .doesNotHaveDuplicates();
            });
  }

  private static Stream<List<Object>> daysWithSeason(final ParkingHoursDO hours) {
    final String season = String.valueOf(hours.season());
    return hours.days().stream().map(day -> List.of(day, season));
  }

  @Test
  void eachSourceIsAnHttpsPageAndNoneWasCheckedInTheFuture() {
    final LocalDate today = LocalDate.now(ZoneId.of("Europe/Sofia"));

    assertThat(zones())
        .allSatisfy(
            zone -> {
              assertThat(zone.source()).startsWith("https://");
              assertThat(zone.checkedOn()).isBeforeOrEqualTo(today);
            });
  }

  @Test
  void aZoneIsToBeCheckedAgain180DaysAfterItWasChecked() {
    final var zone =
        new ParkingZoneDO(
            ParkingZoneKind.BLUE,
            "1000",
            60,
            100,
            null,
            true,
            List.of(),
            "https://example.com/",
            LocalDate.of(2026, 12, 31));

    assertThat(cities.checkAgainFrom(zone)).isEqualTo(LocalDate.of(2027, 6, 29));
  }
}
