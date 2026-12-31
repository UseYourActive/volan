package com.volan.garage.bm.order.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.integration.catalog.boundary.CatalogESI;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;

/** Puts the prices of the catalog on a request, and refuses what is too large. */
@ApplicationScoped
public class OrderPricingBA {

  private final CatalogESI catalog;
  private final OrdersConfig config;

  public OrderPricingBA(final CatalogESI catalog, final OrdersConfig config) {
    this.catalog = catalog;
    this.config = config;
  }

  public List<OrderItemBE> price(final OrderRequestDO request) {
    final List<OrderItemBE> items = request.lines().stream().map(this::price).toList();
    final long total = items.stream().mapToLong(OrderItemBE::totalCents).sum();
    if (total > config.maxTotalCents()) {
      throw new BusinessException(
          OrderErrorCode.ORDER_TOO_LARGE,
          "An order may cost at most " + config.maxTotalCents() + " cents");
    }
    return items;
  }

  private OrderItemBE price(final OrderRequestDO.Line line) {
    final long price =
        catalog
            .findPriceCents(line.sku())
            .orElseThrow(
                () ->
                    new BusinessException(
                        OrderErrorCode.UNKNOWN_PRODUCT, "We do not sell " + line.sku()));
    return new OrderItemBE(line.sku(), line.quantity(), price);
  }
}
