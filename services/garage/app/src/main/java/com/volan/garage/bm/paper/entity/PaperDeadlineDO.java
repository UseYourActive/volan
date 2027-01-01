package com.volan.garage.bm.paper.entity;

import java.time.LocalDate;

/** A day on which something has to be done about a paper. */
public record PaperDeadlineDO(LocalDate dueOn, DeadlineReason reason) {}
