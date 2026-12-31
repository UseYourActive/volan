package com.volan.testdata;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class TestDataTest {

  private final TestData data = TestData.of(7);

  @AfterEach
  void forgetTheSeed() {
    System.clearProperty("testdata.seed");
  }

  @Test
  void theSameSeedGivesTheSameData() {
    assertThat(TestData.of(7).orders(50, 10)).isEqualTo(data.orders(50, 10));
    assertThat(TestData.of(8).orders(50, 10)).isNotEqualTo(TestData.of(7).orders(50, 10));
  }

  @Test
  void aFailedRunCanBeRepeated() {
    final TestData failed = TestData.random();
    System.setProperty("testdata.seed", String.valueOf(failed.seed()));

    assertThat(TestData.random().order()).isEqualTo(failed.order());
  }

  @Test
  void everyOrderFollowsTheRules() {
    final List<String> sold = Product.ALL.stream().map(Product::sku).toList();

    assertThat(data.orders(2000, 100))
        .allSatisfy(
            order -> {
              assertThat(order.items()).hasSizeBetween(1, 6);
              assertThat(order.items()).extracting(NewOrder.Item::sku).doesNotHaveDuplicates();
              assertThat(order.items())
                  .allSatisfy(
                      item -> {
                        assertThat(sold).contains(item.sku());
                        assertThat(item.quantity()).isBetween(1, 10);
                      });
              assertThat(order.placedAt()).isBefore(TestData.END);
            });
  }

  @Test
  void ordersComeOldestFirstAndEachHasItsOwnKey() {
    assertThat(data.orders(500, 20))
        .isSortedAccordingTo(Comparator.comparing(NewOrder::placedAt))
        .extracting(NewOrder::key)
        .doesNotHaveDuplicates();
  }

  @Test
  void aFewCustomersPlaceMostOrders() {
    final Map<String, Long> perCustomer =
        data.orders(2000, 100).stream()
            .collect(Collectors.groupingBy(o -> o.customer().id(), Collectors.counting()));

    final long ofTheBusiest =
        perCustomer.values().stream()
            .sorted(Comparator.reverseOrder())
            .limit(20)
            .mapToLong(Long::longValue)
            .sum();
    assertThat(ofTheBusiest).isBetween(1500L, 1800L);
  }

  @Test
  void bothEndsOfARangeHappen() {
    assertThat(java.util.stream.IntStream.range(0, 200).map(i -> data.between(1, 3)).boxed())
        .contains(1, 2, 3)
        .allMatch(n -> n >= 1 && n <= 3);
  }

  @Test
  void everyBrokenOrderSaysWhatIsWrong() {
    assertThat(data.brokenOrders())
        .hasSizeGreaterThan(5)
        .extracting(BrokenOrder::toString)
        .doesNotHaveDuplicates()
        .allMatch(text -> !text.isBlank());
  }

  @Test
  void customersCannotGetMail() {
    assertThat(data.customers(50)).allMatch(c -> c.email().endsWith("@example.com"));
    assertThat(data.product()).isIn(Product.ALL);
  }
}
