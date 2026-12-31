package com.volan.good.api.order.v1.boundary;

import com.volan.good.bm.order.boundary.OrderFacade;
import com.volan.good.generated.contract.OrderResponse;
import jakarta.ws.rs.Path;
import java.time.Clock;

@Path("/orders")
public class OrderResource {

  public OrderResponse get(final OrderFacade orders, final Clock clock) {
    return new OrderResponse(orders.get(clock).id());
  }
}
