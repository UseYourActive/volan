package com.volan.garage.bm.cost.entity;

import java.time.YearMonth;

/**
 * What one kind cost in one month, already added up.
 *
 * @param lowestKm the smallest reading among them, null when there is none, like highestKm
 */
public record CostPartDO(
    CostKind kind, YearMonth month, long totalCents, Integer lowestKm, Integer highestKm) {}
