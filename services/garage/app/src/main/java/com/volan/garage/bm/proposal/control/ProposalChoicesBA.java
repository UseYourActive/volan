package com.volan.garage.bm.proposal.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.ProposalRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.Set;

/**
 * What somebody has to say, and may say, because of the kind. The fields are named as in the
 * contract.
 */
@ApplicationScoped
public class ProposalChoicesBA {

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  /** The longest proposal, three years, still ends in a year with four digits. */
  private static final LocalDate LATEST = LocalDate.of(9996, 12, 31);

  private static final Set<Integer> PARTS_OF_AN_INSURANCE = Set.of(1, 2, 4);
  private static final Set<Integer> PARTS_OF_A_TAX = Set.of(1, 2);

  public void check(final ProposalRequestDO request) {
    checkCalendar(request.from());
    final PaperKind kind = request.kind();
    checkBelongs("sort", request.sort(), kind, PaperKind.VIGNETTE);
    checkBelongs("startsAt", request.startsAt(), kind, PaperKind.VIGNETTE);
    checkBelongs("result", request.result(), kind, PaperKind.INSPECTION);
    switch (kind) {
      case INSURANCE -> checkParts(request, PARTS_OF_AN_INSURANCE, "must be 1, 2 or 4");
      case TAX -> checkParts(request, PARTS_OF_A_TAX, "must be 1 or 2");
      case VIGNETTE -> {
        checkSaid("sort", request.sort());
        checkStart(request);
        checkNoParts(request);
      }
      case INSPECTION -> {
        checkSaid("result", request.result());
        checkNoParts(request);
      }
    }
  }

  private static void checkCalendar(final LocalDate from) {
    if (from.isBefore(EARLIEST) || from.isAfter(LATEST)) {
      throw new InvalidFieldException("from", "must be from " + EARLIEST + " to " + LATEST);
    }
  }

  private static void checkBelongs(
      final String field, final Object said, final PaperKind kind, final PaperKind itsKind) {
    if (said != null && kind != itsKind) {
      throw new InvalidFieldException(field, "is only for the kind " + itsKind);
    }
  }

  private static void checkSaid(final String field, final Object said) {
    if (said == null) {
      throw new InvalidFieldException(field, "must not be null");
    }
  }

  private static void checkStart(final ProposalRequestDO request) {
    if (request.startsAt() != null && request.sort() != VignetteSort.DAY) {
      throw new InvalidFieldException("startsAt", "is only for the sort " + VignetteSort.DAY);
    }
  }

  private static void checkParts(
      final ProposalRequestDO request, final Set<Integer> allowed, final String message) {
    if (!allowed.contains(request.partsOrOne())) {
      throw new InvalidFieldException("parts", message);
    }
  }

  private static void checkNoParts(final ProposalRequestDO request) {
    if (request.parts() != null) {
      throw new InvalidFieldException(
          "parts", "is only for the kinds " + PaperKind.INSURANCE + " and " + PaperKind.TAX);
    }
  }
}
