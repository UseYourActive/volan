package com.volan.garage.bm.reminder.entity;

import com.volan.garage.bm.paper.entity.DeadlineDO;

/** A deadline that needs a reminder now, and for which step. */
public record DueReminderDO(DeadlineDO deadline, int step) {}
