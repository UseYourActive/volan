package com.volan.garage.bm.proposal.entity;

import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.VignetteSort;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * For which paper somebody wants to know the days. Everything after the day belongs to some kinds
 * only and is null when nobody said it.
 *
 * @param from the chosen first day
 * @param startsAt the time of that day, only for a vignette for one day
 * @param parts in how many parts it is paid
 */
public record ProposalRequestDO(
    PaperKind kind,
    LocalDate from,
    VignetteSort sort,
    LocalTime startsAt,
    InspectionResult result,
    Integer parts) {

  private static final int NOBODY_SAID = 1;

  public int partsOrOne() {
    return parts == null ? NOBODY_SAID : parts;
  }
}
