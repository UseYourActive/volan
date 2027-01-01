package com.volan.garage.bm.reminder.entity;

import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import java.time.Instant;
import java.util.UUID;

/**
 * That a deadline of a paper was announced.
 *
 * @param step so many days before the deadline it was due to be made; a run that came later makes
 *     it with fewer days left
 * @param seenAt null until its owner has seen it
 */
public record ReminderBE(
    UUID id,
    UUID carId,
    UUID paperId,
    PaperDeadlineDO deadline,
    int step,
    Instant createdAt,
    Instant seenAt) {}
