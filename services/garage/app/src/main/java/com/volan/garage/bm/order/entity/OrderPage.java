package com.volan.garage.bm.order.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record OrderPage(List<Order> orders, Long nextAfter) {}
