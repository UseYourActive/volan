package com.volan.garage.bm.order.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.integration.catalog.boundary.CatalogESI;
import java.util.List;
import java.util.Optional;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.LongRange;
import net.jqwik.api.constraints.Size;

/** What must be true for every order, tried with many made-up ones. */
class OrderPricingBAPropertiesTest {

  @Property
  void anOrderIsPricedCompletelyOrRefused(
      @ForAll @Size(min = 1, max = 20) final List<@IntRange(min = 1, max = 100) Integer> quantities,
      @ForAll @LongRange(min = 0, max = 10_000) final long price,
      @ForAll @LongRange(min = 0, max = 1_000_000) final long limit) {
    final OrderPricingBA pricing = new OrderPricingBA(everythingFor(price), () -> limit);
    final OrderRequestDO request =
        new OrderRequestDO(
            "anna",
            "click-0001",
            quantities.stream().map(q -> new OrderRequestDO.Line("TEA-0001", q)).toList());
    final long total = quantities.stream().mapToLong(q -> q * price).sum();

    if (total > limit) {
      assertThatThrownBy(() -> pricing.price(request)).isInstanceOf(BusinessException.class);
    } else {
      final List<OrderItemBE> items = pricing.price(request);
      assertThat(items).extracting(OrderItemBE::quantity).containsExactlyElementsOf(quantities);
      assertThat(items.stream().mapToLong(OrderItemBE::totalCents).sum()).isEqualTo(total);
    }
  }

  private static CatalogESI everythingFor(final long price) {
    final CatalogESI catalog = mock(CatalogESI.class);
    when(catalog.findPriceCents(any())).thenReturn(Optional.of(price));
    return catalog;
  }
}
