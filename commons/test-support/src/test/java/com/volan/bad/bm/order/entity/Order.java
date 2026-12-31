package com.volan.bad.bm.order.entity;

import com.volan.bad.bm.order.control.PriceRules;
import com.volan.bad.generated.contract.OrderResponse;

/** Data that knows rules and the contract. */
public class Order {

  PriceRules rules;
  OrderResponse response;
}
