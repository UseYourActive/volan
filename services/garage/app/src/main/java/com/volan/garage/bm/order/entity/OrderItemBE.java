package com.volan.garage.bm.order.entity;

/** The price is the one of the moment of the order; later changes of the catalog do not matter. */
public record OrderItemBE(String sku, int quantity, long unitPriceCents) {

  public long totalCents() {
    return quantity * unitPriceCents;
  }
}
