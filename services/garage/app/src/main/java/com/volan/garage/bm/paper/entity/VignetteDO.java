package com.volan.garage.bm.paper.entity;

import java.time.LocalTime;

/**
 * What only a vignette has.
 *
 * @param startsAt the time of its first day, only for one day; null when it is not known
 */
public record VignetteDO(VignetteSort sort, LocalTime startsAt) {}
