package com.volan.garage.bm.paper.entity;

import java.util.UUID;

/**
 * A deadline of a paper, with the car it belongs to.
 *
 * @param place its end and when it was added
 * @param daysLeft 0 on the day of the deadline, negative after it
 */
public record DeadlineDO(
    UUID carId,
    String carName,
    UUID paperId,
    PaperKind kind,
    PaperPlaceDO place,
    PaperDeadlineDO deadline,
    int daysLeft) {}
