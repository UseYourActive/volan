package com.volan.garage.bm.order.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItem;
import com.volan.garage.bm.order.entity.OrderRequest;
import com.volan.garage.integration.catalog.boundary.CatalogGateway;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;

/** Puts the prices of the catalog on a request, and refuses what is too large. */
@ApplicationScoped
public class OrderPricing {

  private final CatalogGateway catalog;
  private final OrdersConfig config;

  public OrderPricing(final CatalogGateway catalog, final OrdersConfig config) {
    this.catalog = catalog;
    this.config = config;
  }

  public List<OrderItem> price(final OrderRequest request) {
    final List<OrderItem> items = request.lines().stream().map(this::price).toList();
    final long total = items.stream().mapToLong(OrderItem::totalCents).sum();
    if (total > config.maxTotalCents()) {
      throw new BusinessException(
          OrderErrorCode.ORDER_TOO_LARGE,
          "An order may cost at most " + config.maxTotalCents() + " cents");
    }
    return items;
  }

  private OrderItem price(final OrderRequest.Line line) {
    final long price =
        catalog
            .findPriceCents(line.sku())
            .orElseThrow(
                () ->
                    new BusinessException(
                        OrderErrorCode.UNKNOWN_PRODUCT, "We do not sell " + line.sku()));
    return new OrderItem(line.sku(), line.quantity(), price);
  }
}
