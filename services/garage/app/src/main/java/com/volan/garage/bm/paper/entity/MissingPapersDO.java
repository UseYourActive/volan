package com.volan.garage.bm.paper.entity;

import java.util.List;
import java.util.UUID;

/**
 * A car with the kinds of which it has no paper at all.
 *
 * @param missing empty when it has one of each
 */
public record MissingPapersDO(UUID carId, String carName, List<PaperKind> missing) {

  public MissingPapersDO {
    missing = List.copyOf(missing);
  }
}
