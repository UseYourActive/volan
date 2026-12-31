package com.volan.good.bm.order.boundary;

import com.volan.good.bm.order.control.OrderRepository;
import com.volan.good.bm.order.entity.Order;
import com.volan.good.integration.catalog.boundary.CatalogGateway;
import java.time.Clock;

public class OrderFacade {

  private final OrderRepository repository = new OrderRepository();
  private final CatalogGateway catalog = new CatalogGateway();

  public Order get(final Clock clock) {
    return catalog.price() > 0 ? repository.find(clock) : null;
  }
}
