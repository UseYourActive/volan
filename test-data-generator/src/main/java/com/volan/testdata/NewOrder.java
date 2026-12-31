package com.volan.testdata;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * What a customer asks for. The key is the one of the click: sending the same order again must not
 * make a second one.
 */
public record NewOrder(UUID key, Customer customer, Instant placedAt, List<Item> items) {

  public NewOrder {
    items = List.copyOf(items);
  }

  public record Item(String sku, int quantity) {}

  public NewOrder with(final List<Item> others) {
    return new NewOrder(key, customer, placedAt, others);
  }

  public NewOrder with(final Item only) {
    return with(List.of(only));
  }
}
