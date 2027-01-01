package com.volan.garage.bm.fill.entity;

import java.time.LocalDate;

/** The kilometres a fill says for its day. */
public record FillReadingDO(LocalDate filledOn, int odometerKm) {}
