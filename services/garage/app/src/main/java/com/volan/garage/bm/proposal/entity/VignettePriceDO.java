package com.volan.garage.bm.proposal.entity;

import com.volan.garage.bm.paper.entity.VignetteSort;
import java.time.LocalDate;

/**
 * An official price.
 *
 * @param holdsFrom the first day on which a vignette can begin with it; it ends with the next one
 */
public record VignettePriceDO(LocalDate holdsFrom, VignetteSort sort, int cents) {}
