package com.volan.garage.bm.order.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.integration.catalog.boundary.CatalogESI;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OrderPricingBATest {

  private final CatalogESI catalog = mock(CatalogESI.class);
  private final OrderPricingBA pricing = new OrderPricingBA(catalog, () -> 1000);

  @BeforeEach
  void catalogSellsTea() {
    when(catalog.findPriceCents("TEA-0001")).thenReturn(Optional.of(100L));
    when(catalog.findPriceCents("XXX-0001")).thenReturn(Optional.empty());
  }

  @Test
  void anOrderMayCostExactlyTheLimit() {
    assertThat(pricing.price(request("TEA-0001", 10)))
        .containsExactly(new OrderItemBE("TEA-0001", 10, 100));
  }

  @Test
  void oneStepAboveTheLimitIsRefused() {
    assertRefused(request("TEA-0001", 11), OrderErrorCode.ORDER_TOO_LARGE);
  }

  @Test
  void anUnknownProductIsRefused() {
    assertRefused(request("XXX-0001", 1), OrderErrorCode.UNKNOWN_PRODUCT);
  }

  private void assertRefused(final OrderRequestDO request, final OrderErrorCode code) {
    assertThatThrownBy(() -> pricing.price(request))
        .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.code()).isEqualTo(code));
  }

  private static OrderRequestDO request(final String sku, final int quantity) {
    return new OrderRequestDO(
        "anna", "click-0001", List.of(new OrderRequestDO.Line(sku, quantity)));
  }
}
