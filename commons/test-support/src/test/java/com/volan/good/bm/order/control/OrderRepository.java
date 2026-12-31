package com.volan.good.bm.order.control;

import com.volan.good.bm.order.entity.Order;
import com.volan.good.generated.db.TOrder;
import java.time.Clock;
import java.time.Instant;

public class OrderRepository {

  public Order find(final Clock clock) {
    return new Order(TOrder.TABLE.getName() + Instant.now(clock));
  }
}
