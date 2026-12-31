package com.volan.garage.bm.proposal.control;

import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.VignettePriceDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/**
 * The official prices of vignettes up to 3.5 t. A new price is one more line; the old ones stay,
 * because people also enter older papers. The sources are in docs/paper-rules.md.
 */
@ApplicationScoped
public class VignettePriceBA {

  private static final LocalDate MAY_2025 = LocalDate.of(2025, 5, 1);

  /** The vignette for one day did not exist before. */
  private static final LocalDate FIRST_DAY_VIGNETTE = LocalDate.of(2026, 2, 3);

  private static final LocalDate AUGUST_2026 = LocalDate.of(2026, 8, 1);

  private static final List<VignettePriceDO> PRICES =
      List.of(
          new VignettePriceDO(MAY_2025, VignetteSort.WEEKEND, 511),
          new VignettePriceDO(MAY_2025, VignetteSort.WEEK, 767),
          new VignettePriceDO(MAY_2025, VignetteSort.MONTH, 1_534),
          new VignettePriceDO(MAY_2025, VignetteSort.QUARTER, 2_761),
          new VignettePriceDO(MAY_2025, VignetteSort.YEAR, 4_960),
          new VignettePriceDO(FIRST_DAY_VIGNETTE, VignetteSort.DAY, 409),
          new VignettePriceDO(AUGUST_2026, VignetteSort.DAY, 530),
          new VignettePriceDO(AUGUST_2026, VignetteSort.WEEKEND, 660),
          new VignettePriceDO(AUGUST_2026, VignetteSort.WEEK, 1_000),
          new VignettePriceDO(AUGUST_2026, VignetteSort.MONTH, 1_990),
          new VignettePriceDO(AUGUST_2026, VignetteSort.QUARTER, 3_590),
          new VignettePriceDO(AUGUST_2026, VignetteSort.YEAR, 6_450));

  /**
   * @return null when none is known for this day
   */
  public Integer centsOn(final LocalDate firstDay, final VignetteSort sort) {
    return PRICES.stream()
        .filter(price -> price.sort() == sort && !price.holdsFrom().isAfter(firstDay))
        .max(Comparator.comparing(VignettePriceDO::holdsFrom))
        .map(VignettePriceDO::cents)
        .orElse(null);
  }
}
