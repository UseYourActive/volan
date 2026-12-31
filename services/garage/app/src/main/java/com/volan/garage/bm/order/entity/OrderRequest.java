package com.volan.garage.bm.order.entity;

import java.util.List;

/** What a customer asks for. Prices are not part of it: we never take them from a customer. */
public record OrderRequest(String customerId, String idempotencyKey, List<Line> lines) {

  public OrderRequest {
    lines = List.copyOf(lines);
  }

  public record Line(String sku, int quantity) {}

  /** The same content, so a repeated click and not another order with a reused key. */
  public boolean asksFor(final Order order) {
    return lines.equals(
        order.items().stream().map(item -> new Line(item.sku(), item.quantity())).toList());
  }
}
