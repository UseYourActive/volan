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
  void anOtherProgramReadsWhatWeWrite() throws Exception {
    final List<JsonNode> lines = run("orders", "30", "--customers", "4", "--seed", "9");
    final List<NewOrder> orders = TestData.of(9).orders(30, 4);

    assertThat(lines).hasSize(30);
    for (int i = 0; i < 30; i++) {
      final NewOrder order = orders.get(i);
      final JsonNode line = lines.get(i);
      assertThat(line.get("key").asText()).isEqualTo(order.key().toString());
      assertThat(line.get("customer").get("name").asText()).isEqualTo(order.customer().name());
      assertThat(line.get("placedAt").asText()).isEqualTo(order.placedAt().toString());
      assertThat(line.get("items")).hasSameSizeAs(order.items());
      assertThat(line.get("items").get(0).get("quantity").asInt())
          .isEqualTo(order.items().getFirst().quantity());
    }
  }

  @Test
  void namesWithSignsSurvive() throws Exception {
    assertThat(run("customers", "300"))
        .extracting(c -> c.get("name").asText())
        .contains("Kim \"Kit\" Larsen, Jr.", "Мария Димитрова");
    assertThat(new ObjectMapper().readTree(Json.of(List.of("a\\b\n\u0001"))).get(0).asText())
        .isEqualTo("a\\b\n\u0001");
    assertThat(Json.of(java.util.Arrays.asList(true, null))).isEqualTo("[true,null]");
  }

  @Test
  void productsNeedNoNumber() throws Exception {
    assertThat(run("products")).hasSameSizeAs(Product.ALL);
  }

  @Test
  void aWrongCallIsExplained() {
    for (final List<String> wrong :
        List.of(
            List.<String>of(),
            List.of("orders"),
            List.of("orders", "many"),
            List.of("orders", "5", "--seed"),
            List.of("cars", "5"))) {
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
