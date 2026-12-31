package com.volan.testdata;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;

class MainTest {

  @Test
  void anOtherProgramReadsOurCars() throws Exception {
    final List<JsonNode> lines = run("cars", "200", "--members", "4", "--seed", "7");
    final List<NewCar> cars = TestData.of(7).cars(200, 4);

    assertThat(lines).hasSize(200);
    for (int i = 0; i < 200; i++) {
      final NewCar car = cars.get(i);
      final JsonNode line = lines.get(i);
      assertThat(line.get("key").asText()).isEqualTo(car.key().toString());
      assertThat(line.get("owner").asText()).isEqualTo(car.owner());
      assertThat(line.get("name").asText()).isEqualTo(car.name());
      assertThat(line.get("plate").textValue()).isEqualTo(car.plate());
      assertThat(line.get("make").textValue()).isEqualTo(car.make());
      assertThat(line.get("model").textValue()).isEqualTo(car.model());
      assertThat(line.get("year").isNull() ? null : line.get("year").intValue())
          .isEqualTo(car.year());
      assertThat(line.get("fuel").textValue()).isEqualTo(car.fuel());
    }
  }

  @Test
  void withoutMembersThereIsOneForTenCars() throws Exception {
    assertThat(run("cars", "200", "--seed", "7"))
        .isEqualTo(run("cars", "200", "--members", "20", "--seed", "7"));
    assertThat(run("cars", "5", "--members", "0")).hasSize(5);
  }

  @Test
  void namesWithSignsSurvive() throws Exception {
    assertThat(run("cars", "300"))
        .extracting(c -> c.get("name").asText())
        .contains("The \"fast\" one, red", "Колата на баба");
    assertThat(new ObjectMapper().readTree(Json.of(List.of("a\\b\n\u0001"))).get(0).asText())
        .isEqualTo("a\\b\n\u0001");
    assertThat(Json.of(java.util.Arrays.asList(true, null))).isEqualTo("[true,null]");
  }

  @Test
  void aWrongCallIsExplained() {
    for (final List<String> wrong :
        List.of(
            List.<String>of(),
            List.of("cars"),
            List.of("cars", "many"),
            List.of("cars", "5", "--members"),
            List.of("cars", "5", "--members", "-1"),
            List.of("cars", "5", "--seed"),
            List.of("cars", "5", "--seed", "x"),
            List.of("boats", "5"))) {
      assertThatIllegalArgumentException()
          .isThrownBy(() -> Main.write(wrong, System.out))
          .withMessageMatching(".+");
    }
  }

  private static List<JsonNode> run(final String... args) throws Exception {
    final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    Main.write(List.of(args), new PrintStream(bytes, true, StandardCharsets.UTF_8));
    final ObjectMapper mapper = new ObjectMapper();
    final List<JsonNode> all = new java.util.ArrayList<>();
    for (final String line : bytes.toString(StandardCharsets.UTF_8).split("\n")) {
      all.add(mapper.readTree(line));
    }
    return all;
  }
}
