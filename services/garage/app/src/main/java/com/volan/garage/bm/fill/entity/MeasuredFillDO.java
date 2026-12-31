package com.volan.garage.bm.fill.entity;

/**
 * A fill with what the others of its car say about it.
 *
 * @param consumptionPer100Km in thousandths of the unit of the amount, null when nobody can say it
 */
public record MeasuredFillDO(FillBE fill, Long consumptionPer100Km) {}
