package com.volan.garage.bm.order.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.ConflictException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class OrderBETest {

  @ParameterizedTest
  @CsvSource({
    "PLACED,    PLACED,    false",
    "PLACED,    SHIPPED,   true",
    "PLACED,    CANCELLED, true",
    "SHIPPED,   PLACED,    false",
    "SHIPPED,   SHIPPED,   false",
    "SHIPPED,   CANCELLED, false",
    "CANCELLED, PLACED,    false",
    "CANCELLED, SHIPPED,   false",
    "CANCELLED, CANCELLED, false"
  })
  void onlyTheseStepsAreAllowed(
      final OrderStatus from, final OrderStatus to, final boolean allowed) {
    final OrderBE order = order(from);

    if (allowed) {
      assertThat(order.become(to).status()).isEqualTo(to);
    } else {
      assertThatThrownBy(() -> order.become(to)).isInstanceOf(ConflictException.class);
    }
  }

  @Test
  void theTotalIsTheSumOfAllItems() {
    assertThat(order(OrderStatus.PLACED).totalCents()).isEqualTo(2 * 499 + 1000);
  }

  @Test
  void onlyTheCustomerAndSupportSeeAnOrder() {
    final OrderBE order = order(OrderStatus.PLACED);

    assertThat(new RequesterDO("anna", false).maySee(order)).isTrue();
    assertThat(new RequesterDO("boris", false).maySee(order)).isFalse();
    assertThat(new RequesterDO("olga", true).maySee(order)).isTrue();
  }

  private static OrderBE order(final OrderStatus status) {
    return new OrderBE(
        UUID.randomUUID(),
        "anna",
        status,
        Instant.EPOCH,
        List.of(new OrderItemBE("TEA-0001", 2, 499), new OrderItemBE("CUP-0001", 1, 1000)));
  }
}
