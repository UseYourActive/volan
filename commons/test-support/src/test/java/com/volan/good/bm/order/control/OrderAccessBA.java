package com.volan.good.bm.order.control;

import com.volan.good.bm.order.entity.OrderBE;
import com.volan.good.generated.db.TOrder;
import java.time.Clock;
import java.time.Instant;

public class OrderAccessBA {

  public OrderBE find(final Clock clock) {
    return new OrderBE(TOrder.TABLE.getName() + Instant.now(clock));
  }
}
