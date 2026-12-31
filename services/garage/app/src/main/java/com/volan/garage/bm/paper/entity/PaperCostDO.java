package com.volan.garage.bm.paper.entity;

import java.time.YearMonth;

/**
 * What all papers of one kind cost together that begin in one month, and their smallest and largest
 * kilometres.
 *
 * @param totalCents 0 when none of them has a price
 * @param lowestKm null when none of them says its kilometres, like highestKm; only inspections that
 *     were done do
 */
public record PaperCostDO(
    PaperKind kind, YearMonth month, long totalCents, Integer lowestKm, Integer highestKm) {}
