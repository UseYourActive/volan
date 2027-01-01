package com.volan.garage.bm.parking.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingHoursDO;
import com.volan.garage.bm.parking.entity.ParkingSeasonDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import com.volan.garage.bm.parking.entity.ParkingZoneKind;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.MonthDay;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ParkingFileBATest {

  private static final String GOOD =
      """
      [{"key": "example", "nameBg": "Пример", "nameEn": "Example", "zones": [{
        "kind": "BLUE", "number": "1000", "minutesPerMessage": 60, "priceCents": 100,
        "mostMinutes": 120, "freeOnHolidays": true,
        "hours": [{"days": ["MONDAY"], "opensAt": "08:30", "closesAt": "20:00",
          "season": {"firstDay": "10-01", "lastDay": "04-30"}}],
        "source": "https://example.com/", "checkedOn": "2026-12-31"}]}]
      """;

  private static List<ParkingCityDO> read(final String file) throws IOException {
    return new ParkingFileBA()
        .read(new ByteArrayInputStream(file.getBytes(StandardCharsets.UTF_8)));
  }

  private static String goodWith(final String part, final String other) {
    assertThat(GOOD).contains(part);
    return GOOD.replace(part, other);
  }

  @Test
  void everythingInTheFileIsRead() throws IOException {
    final var hours =
        new ParkingHoursDO(
            List.of(DayOfWeek.MONDAY),
            LocalTime.of(8, 30),
            LocalTime.of(20, 0),
            new ParkingSeasonDO(MonthDay.of(10, 1), MonthDay.of(4, 30)));
    final var zone =
        new ParkingZoneDO(
            ParkingZoneKind.BLUE,
            "1000",
            60,
            100,
            120,
            true,
            List.of(hours),
            "https://example.com/",
            LocalDate.of(2026, 12, 31));

    assertThat(read(GOOD))
        .containsExactly(new ParkingCityDO("example", "Пример", "Example", List.of(zone)));
  }

  @Test
  void onlyTheLongestStayAndTheSeasonMayBeLeftOut() throws IOException {
    final var stay = read(goodWith("\"mostMinutes\": 120, ", "")).getFirst().zones().getFirst();
    final var season =
        read(goodWith(",\n    \"season\": {\"firstDay\": \"10-01\", \"lastDay\": \"04-30\"}", ""))
            .getFirst()
            .zones()
            .getFirst();

    assertThat(stay.mostMinutes()).isNull();
    assertThat(season.hours().getFirst().season()).isNull();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "key",
        "nameBg",
        "nameEn",
        "zones",
        "kind",
        "number",
        "minutesPerMessage",
        "priceCents",
        "freeOnHolidays",
        "hours",
        "days",
        "opensAt",
        "closesAt",
        "firstDay",
        "lastDay",
        "source",
        "checkedOn"
      })
  void aValueThatIsMissingIsRefusedByItsName(final String name) throws IOException {
    final JsonNode file = new ObjectMapper().readTree(GOOD);
    ((ObjectNode) file.findParent(name)).remove(name);

    assertThatThrownBy(() -> read(file.toString()))
        .isInstanceOf(JsonMappingException.class)
        .hasMessageContaining(name);
  }

  @ParameterizedTest
  @CsvSource(
      quoteCharacter = '\'',
      value = {
        // A typo would be a zone without a longest stay
        "'\"mostMinutes\"', '\"mostMinute\"'",
        "'\"mostMinutes\": 120', '\"mostMinutes\": 120, \"mostMinutes\": 180'",
        // Worked out, never written
        "'\"checkedOn\"', '\"checkAgainFrom\": \"2027-06-29\", \"checkedOn\"'",
        "'\"priceCents\": 100', '\"priceCents\": 1.02'",
        "'\"priceCents\": 100', '\"priceCents\": null'",
        "'\"priceCents\": 100', '\"priceCents\": \"100\"'",
        "'\"BLUE\"', '\"YELLOW\"'",
        "'\"BLUE\"', '0'",
        "'\"08:30\"', '\"8:30\"'",
        "'\"08:30\"', '\"08:30:15\"'",
        "'\"20:00\"', '\"24:00\"'",
        "'\"10-01\"', '\"--10-01\"'",
        "'\"04-30\"', '\"04-31\"'",
        "'\"2026-12-31\"', '\"2026-02-30\"'",
        "'\"2026-12-31\"}]}]', '\"2026-12-31\"}]}] []'"
      })
  void whatIsWrittenWrongIsRefused(final String part, final String wrong) {
    assertThatThrownBy(() -> read(goodWith(part, wrong))).isInstanceOf(IOException.class);
  }
}
