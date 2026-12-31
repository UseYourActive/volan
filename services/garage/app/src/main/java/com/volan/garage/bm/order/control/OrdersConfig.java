package com.volan.garage.bm.order.control;

import io.smallrye.config.ConfigMapping;

@ConfigMapping(prefix = "orders")
public interface OrdersConfig {

  long maxTotalCents();
}
