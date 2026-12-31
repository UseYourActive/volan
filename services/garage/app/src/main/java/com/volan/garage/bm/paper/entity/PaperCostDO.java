package com.volan.garage.bm.paper.entity;

import java.time.YearMonth;

/** What all papers of one kind cost together that begin in one month. */
public record PaperCostDO(PaperKind kind, YearMonth month, long totalCents) {}
