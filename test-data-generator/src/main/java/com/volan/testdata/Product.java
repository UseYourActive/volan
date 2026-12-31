package com.volan.testdata;

import java.util.List;

/** Something the catalog sells. The stand-ins of the services sell the same for the same price. */
public record Product(String sku, String name, long priceCents) {

  public static final List<Product> ALL =
      List.of(
          new Product("TEA-0001", "Green tea", 499),
          new Product("TEA-0002", "Black tea", 450),
          new Product("TEA-0003", "Mountain herbs", 625),
          new Product("CUP-0001", "Cup", 890),
          new Product("CUP-0002", "Glass with two walls", 1250),
          new Product("TIN-0001", "Tin", 299),
          new Product("POT-0001", "Cast iron pot", 6900),
          new Product("BAG-0001", "Paper bag", 1));
}
