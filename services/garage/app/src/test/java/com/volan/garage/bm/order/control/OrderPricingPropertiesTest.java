package com.volan.garage.bm.order.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.order.entity.OrderItem;
import com.volan.garage.bm.order.entity.OrderRequest;
import com.volan.garage.integration.catalog.boundary.CatalogGateway;
import java.util.List;
import java.util.Optional;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.LongRange;
import net.jqwik.api.constraints.Size;

/** What must be true for every order, tried with many made-up ones. */
class OrderPricingPropertiesTest {

  @Property
  void anOrderIsPricedCompletelyOrRefused(
      @ForAll @Size(min = 1, max = 20) final List<@IntRange(min = 1, max = 100) Integer> quantities,
      @ForAll @LongRange(min = 0, max = 10_000) final long price,
      @ForAll @LongRange(min = 0, max = 1_000_000) final long limit) {
    final OrderPricing pricing = new OrderPricing(everythingFor(price), () -> limit);
    final OrderRequest request =
        new OrderRequest(
            "anna",
            "click-0001",
            quantities.stream().map(q -> new OrderRequest.Line("TEA-0001", q)).toList());
    final long total = quantities.stream().mapToLong(q -> q * price).sum();

    if (total > limit) {
      assertThatThrownBy(() -> pricing.price(request)).isInstanceOf(BusinessException.class);
    } else {
      final List<OrderItem> items = pricing.price(request);
      assertThat(items).extracting(OrderItem::quantity).containsExactlyElementsOf(quantities);
      assertThat(items.stream().mapToLong(OrderItem::totalCents).sum()).isEqualTo(total);
    }
  }

  private static CatalogGateway everythingFor(final long price) {
    final CatalogGateway catalog = mock(CatalogGateway.class);
    when(catalog.findPriceCents(any())).thenReturn(Optional.of(price));
    return catalog;
  }
}
