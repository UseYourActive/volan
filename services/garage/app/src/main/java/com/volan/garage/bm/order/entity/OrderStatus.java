package com.volan.garage.bm.order.entity;

/** The life of an order. */
public enum OrderStatus {
  PLACED,
  SHIPPED,
  CANCELLED;

  /** Without a default on purpose: a new state does not compile until its steps are decided. */
  public boolean canBecome(final OrderStatus next) {
    return switch (this) {
      case PLACED -> next == SHIPPED || next == CANCELLED;
      case SHIPPED, CANCELLED -> false;
    };
  }
}
