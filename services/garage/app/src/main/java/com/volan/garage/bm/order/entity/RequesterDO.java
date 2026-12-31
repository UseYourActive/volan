package com.volan.garage.bm.order.entity;

/** Who asks, without anything of HTTP or tokens. */
public record RequesterDO(String userId, boolean support) {

  public boolean maySee(final OrderBE order) {
    return support || order.customerId().equals(userId);
  }
}
