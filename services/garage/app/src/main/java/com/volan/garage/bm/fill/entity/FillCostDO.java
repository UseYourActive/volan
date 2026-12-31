package com.volan.garage.bm.fill.entity;

import java.time.YearMonth;

/** What all fills of one month cost together, and their smallest and largest kilometres. */
public record FillCostDO(YearMonth month, long totalCents, int lowestKm, int highestKm) {}
