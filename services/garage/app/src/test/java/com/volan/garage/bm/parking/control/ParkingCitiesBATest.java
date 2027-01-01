package com.volan.garage.bm.parking.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingHoursDO;
import com.volan.garage.bm.parking.entity.ParkingSeasonDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import com.volan.garage.bm.parking.entity.ParkingZoneKind;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.MonthDay;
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

  /** 2028 has a 29 February. Hours without a season hold on every day. */
  @Test
  void eachDayOfTheYearIsInExactlyOneSeasonOfAZone() {
    final List<MonthDay> year =
        LocalDate.of(2028, 1, 1).datesUntil(LocalDate.of(2029, 1, 1)).map(MonthDay::from).toList();

    assertThat(zones())
        .allSatisfy(
            zone -> {
              final List<ParkingSeasonDO> seasons =
                  zone.hours().stream().map(ParkingHoursDO::season).distinct().toList();
              assertThat(year)
                  .allSatisfy(
                      day ->
                          assertThat(seasons)
                              .filteredOn(season -> season == null || isIn(season, day))
                              .hasSize(1));
            });
  }

  private static boolean isIn(final ParkingSeasonDO season, final MonthDay day) {
    final boolean started = !day.isBefore(season.firstDay());
    final boolean notOver = !day.isAfter(season.lastDay());
    return season.firstDay().isAfter(season.lastDay()) ? started || notOver : started && notOver;
  }

  @Test
  void theGreenZoneOfBurgasHasASummerAndAWinter() {
    final ParkingZoneDO green =
        zones().stream().filter(zone -> "1357".equals(zone.number())).findFirst().orElseThrow();

    assertThat(green.hours())
        .containsExactly(
            new ParkingHoursDO(
                List.of(DayOfWeek.values()),
                LocalTime.of(11, 0),
                LocalTime.of(20, 0),
                new ParkingSeasonDO(MonthDay.of(5, 1), MonthDay.of(9, 30))),
            new ParkingHoursDO(
                List.of(
                    DayOfWeek.MONDAY,
                    DayOfWeek.TUESDAY,
                    DayOfWeek.WEDNESDAY,
                    DayOfWeek.THURSDAY,
                    DayOfWeek.FRIDAY),
                LocalTime.of(9, 0),
                LocalTime.of(19, 0),
                new ParkingSeasonDO(MonthDay.of(10, 1), MonthDay.of(4, 30))));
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
