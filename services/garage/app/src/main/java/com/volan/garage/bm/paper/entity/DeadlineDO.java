package com.volan.garage.bm.paper.entity;

import java.time.LocalDate;
import java.util.UUID;

/**
 * The end of a paper that counts.
 *
 * @param daysLeft 0 on the last day, negative after it
 */
public record DeadlineDO(
    UUID carId, String carName, UUID paperId, PaperKind kind, LocalDate validUntil, int daysLeft) {}
