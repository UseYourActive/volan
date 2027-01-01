package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.CARS;
import static com.volan.garage.testing.CarSteps.add;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.ParkingSteps.askParking;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.parking.control.ParkingCitiesBA;
import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingHoursDO;
import com.volan.garage.bm.parking.entity.ParkingSeasonDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import com.volan.garage.bm.parking.entity.ParkingZoneKind;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.MonthDay;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ParkingResourceTest {

  private static final List<String> MONDAY_TO_FRIDAY =
      List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY");
  private static final List<String> MONDAY_TO_SATURDAY =
      List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY");
  private static final List<String> EVERY_DAY =
      List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY");

  private static final String SOFIA = "https://parking.sofiatraffic.bg/";
  private static final String VARNA = "https://varnaparking.bg/";

  private static final String BURGAS_BLUE =
      "https://www.transportburgas.bg/bg/%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B2-%D0%BF%D0%BB%D0%B0%D1%82%D0%B5%D0%BD%D0%B8-%D0%B7%D0%BE%D0%BD%D0%B8-%D0%B3%D1%80%D0%B0%D0%B4-%D0%B1%D1%83%D1%80%D0%B3%D0%B0%D1%81";
  private static final String BURGAS_GREEN =
      "https://www.transportburgas.bg/bg/%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B2-%D0%B7%D0%B5%D0%BB%D0%B5%D0%BD%D0%B0-%D0%B7%D0%BE%D0%BD%D0%B0-%D0%B3%D1%80%D0%B0%D0%B4-%D0%B1%D1%83%D1%80%D0%B3%D0%B0%D1%81";

  /** Written by hand from the pages of the operators. Burgas names no longest stay. */
  private static final List<Map<String, Object>> CITIES =
      List.of(
          Map.of(
              "key",
              "burgas",
              "nameBg",
              "Бургас",
              "nameEn",
              "Burgas",
              "zones",
              List.of(
                  zoneOfBurgas(
                      "BLUE", "1356", BURGAS_BLUE, hours(MONDAY_TO_FRIDAY, "09:00", "19:00")),
                  zoneOfBurgas(
                      "GREEN",
                      "1357",
                      BURGAS_GREEN,
                      hoursIn("05-01", "09-30", EVERY_DAY, "11:00", "20:00"),
                      hoursIn("10-01", "04-30", MONDAY_TO_FRIDAY, "09:00", "19:00")))),
          Map.of(
              "key",
              "sofia",
              "nameBg",
              "София",
              "nameEn",
              "Sofia",
              "zones",
              List.of(
                  zone(
                      "BLUE", "1302", 102, 120, SOFIA, hours(MONDAY_TO_SATURDAY, "08:30", "20:00")),
                  zone(
                      "GREEN",
                      "1303",
                      51,
                      240,
                      SOFIA,
                      hours(MONDAY_TO_FRIDAY, "08:30", "19:30"),
                      hours(List.of("SATURDAY"), "10:00", "18:00")))),
          Map.of(
              "key",
              "varna",
              "nameBg",
              "Варна",
              "nameEn",
              "Varna",
              "zones",
              List.of(
                  zone("BLUE", "1352", 51, 180, VARNA, hours(EVERY_DAY, "09:00", "20:00")),
                  zone(
                      "GREEN",
                      "1353",
                      51,
                      300,
                      VARNA,
                      hours(MONDAY_TO_FRIDAY, "09:00", "19:00")))));

  @Inject Database database;

  @SafeVarargs
  private static Map<String, Object> zone(
      final String kind,
      final String number,
      final int priceCents,
      final int mostMinutes,
      final String source,
      final Map<String, Object>... hours) {
    return Map.of(
        "kind",
        kind,
        "number",
        number,
        "minutesPerMessage",
        60,
        "priceCents",
        priceCents,
        "mostMinutes",
        mostMinutes,
        "freeOnHolidays",
        true,
        "hours",
        List.of(hours),
        "source",
        source,
        "checkedOn",
        "2026-12-31",
        "checkAgainFrom",
        "2027-06-29");
  }

  @SafeVarargs
  private static Map<String, Object> zoneOfBurgas(
      final String kind,
      final String number,
      final String source,
      final Map<String, Object>... hours) {
    return Map.of(
        "kind",
        kind,
        "number",
        number,
        "minutesPerMessage",
        60,
        "priceCents",
        100,
        "freeOnHolidays",
        true,
        "hours",
        List.of(hours),
        "source",
        source,
        "checkedOn",
        "2027-01-01",
        "checkAgainFrom",
        "2027-06-30");
  }

  private static Map<String, Object> hoursIn(
      final String firstDay,
      final String lastDay,
      final List<String> days,
      final String opensAt,
      final String closesAt) {
    return Map.of(
        "days",
        days,
        "opensAt",
        opensAt,
        "closesAt",
        closesAt,
        "season",
        Map.of("firstDay", firstDay, "lastDay", lastDay));
  }

  private static Map<String, Object> hours(
      final List<String> days, final String opensAt, final String closesAt) {
    return Map.of("days", days, "opensAt", opensAt, "closesAt", closesAt);
  }

  @BeforeEach
  void startFresh() {
    database.clean();
  }

  /**
   * @param plate null when it has none
   */
  private static String carOfAnna(final String plate) {
    return add(member("anna"), "click-0001", "Family car", plate)
        .statusCode(201)
        .extract()
        .path("carId");
  }

  private static Map<String, Object> parkingOf(final String car) {
    return askParking(member("anna"), car).statusCode(200).extract().path("$");
  }

  @ParameterizedTest
  @ValueSource(strings = {"CA 1234 AB", "са1234ав", "CA-1234-AB"})
  void theMessageIsThePlateInLatinLettersAndTheZonesAreThoseOfAllCities(final String plate) {
    assertThat(parkingOf(carOfAnna(plate)))
        .isEqualTo(Map.of("message", "CA1234AB", "cities", CITIES));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"  "})
  void aCarWithoutAPlateHasNoMessageButTheCities(final String plate) {
    assertThat(parkingOf(carOfAnna(plate)))
        .isEqualTo(Map.of("messageMissing", "NO_PLATE", "cities", CITIES));
  }

  @ParameterizedTest
  @ValueSource(strings = {"СА 1234 Ж", "A 12", "AB12345678"})
  void aPlateThatDoesNotFitHasNoMessageButTheCities(final String plate) {
    assertThat(parkingOf(carOfAnna(plate)))
        .isEqualTo(Map.of("messageMissing", "PLATE_DOES_NOT_FIT", "cities", CITIES));
  }

  @Test
  void anArchivedCarAnswersLikeAnyOther() {
    final String car = carOfAnna("CA 1234 AB");
    archive(member("anna"), car).statusCode(200);
    final var before = database.cars();

    assertThat(parkingOf(car)).isEqualTo(Map.of("message", "CA1234AB", "cities", CITIES));
    assertThat(database.cars()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotTellTheCarFromOneThatDoesNotExist() {
    final String car = carOfAnna("CA 1234 AB");

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      askParking(member("boris"), unknown)
          .statusCode(404)
          .contentType("application/problem+json")
          .body("code", is("CAR_NOT_FOUND"))
          .body("$", not(hasKey("cities")));
    }
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    askParking(given(), UUID.randomUUID()).statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberAsks(final String role) {
    given()
        .auth()
        .oauth2(TestIdentity.token("anna", role))
        .get(CARS + "/" + carOfAnna("CA 1234 AB") + "/parking")
        .then()
        .statusCode(403);
  }

  /** With a made-up city, so that it holds whatever the file of the cities says. */
  @Test
  void aSeasonIsSaidAsMonthAndDayAndAMissingLongestStayIsLeftOut() {
    final var winter =
        new ParkingHoursDO(
            List.of(DayOfWeek.SUNDAY),
            LocalTime.of(9, 0),
            LocalTime.of(18, 5),
            new ParkingSeasonDO(MonthDay.of(10, 1), MonthDay.of(4, 30)));
    final var zone =
        new ParkingZoneDO(
            ParkingZoneKind.GREEN,
            "1000",
            60,
            100,
            null,
            false,
            List.of(winter),
            "https://example.com/",
            LocalDate.of(2026, 12, 31));
    final ParkingCitiesBA cities = mock(ParkingCitiesBA.class);
    when(cities.list())
        .thenReturn(List.of(new ParkingCityDO("example", "Пример", "Example", List.of(zone))));
    when(cities.checkAgainFrom(any())).thenReturn(LocalDate.of(2027, 6, 29));
    QuarkusMock.installMockForType(cities, ParkingCitiesBA.class);

    final Map<String, Object> shown =
        askParking(member("anna"), carOfAnna(null)).extract().path("cities[0].zones[0]");

    assertThat(shown)
        .doesNotContainKey("mostMinutes")
        .containsEntry("freeOnHolidays", false)
        .containsEntry(
            "hours",
            List.of(
                Map.of(
                    "days",
                    List.of("SUNDAY"),
                    "opensAt",
                    "09:00",
                    "closesAt",
                    "18:05",
                    "season",
                    Map.of("firstDay", "10-01", "lastDay", "04-30"))));
  }

  @Test
  void plateAndMessageAreNeverInTheLogAlsoNotAfterAFault() {
    try (LogLines log = new LogLines()) {
      final String car = carOfAnna("CA 1234 AB");
      parkingOf(car);
      askParking(member("boris"), car).statusCode(404);

      final ParkingCitiesBA broken = mock(ParkingCitiesBA.class);
      when(broken.list()).thenThrow(new IllegalStateException("made-up fault"));
      QuarkusMock.installMockForType(broken, ParkingCitiesBA.class);
      askParking(member("anna"), car).statusCode(500);

      // The fault itself was heard
      assertThat(log.text())
          .contains("Unexpected fault", "made-up fault")
          .doesNotContain("CA 1234 AB", "CA1234AB");
    }
  }
}
