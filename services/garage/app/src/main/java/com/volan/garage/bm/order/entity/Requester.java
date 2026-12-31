package com.volan.garage.bm.order.entity;

/** Who asks, without anything of HTTP or tokens. */
public record Requester(String userId, boolean support) {

  public boolean maySee(final Order order) {
    return support || order.customerId().equals(userId);
  }
}
