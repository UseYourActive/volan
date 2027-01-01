package com.volan.garage.bm.paper.entity;

import java.util.List;
import java.util.UUID;

/**
 * What the deadlines of a paper follow from, with the car it belongs to.
 *
 * @param current it counts for its kind; the others are history
 * @param payments all its parts, also those that are paid; empty when it has none
 */
public record PaperPartsDO(
    UUID carId,
    UUID paperId,
    PaperKind kind,
    PaperPlaceDO place,
    boolean current,
    List<PaymentDO> payments) {

  public PaperPartsDO {
    payments = List.copyOf(payments);
  }
}
