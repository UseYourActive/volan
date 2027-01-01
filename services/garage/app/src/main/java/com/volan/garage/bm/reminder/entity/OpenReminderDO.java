package com.volan.garage.bm.reminder.entity;

import com.volan.garage.bm.paper.entity.DeadlineDO;
import java.util.UUID;

/** A reminder that its owner has not seen, with its deadline as it is today. */
public record OpenReminderDO(UUID reminderId, DeadlineDO deadline) {}
