package com.volan.good.bm.order.boundary;

import com.volan.good.bm.order.control.OrderAccessBA;
import com.volan.good.bm.order.entity.OrderBE;
import com.volan.good.integration.catalog.boundary.CatalogESI;
import java.time.Clock;

public class OrderBF {

  private final OrderAccessBA access = new OrderAccessBA();
  private final CatalogESI catalog = new CatalogESI();

  public OrderBE get(final Clock clock) {
    return catalog.price() > 0 ? access.find(clock) : null;
  }
}
