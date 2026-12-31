package com.volan.garage.bm.paper.control;

import com.volan.commons.error.BusinessException;
import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.InspectionDO;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperErrorCode;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;

/** The days a paper can have. */
@ApplicationScoped
public class PaperDaysBA {

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  /** A year with more digits would not fit the form of a day in the contract. */
  private static final LocalDate LATEST = LocalDate.of(9999, 12, 31);

  public void check(final PaperDetailsDO details) {
    checkCalendar("validFrom", details.validFrom());
    checkCalendar("validUntil", details.validUntil());
    checkFailedInspection(details);
    if (details.validUntil().isBefore(details.validFrom())) {
      throw new BusinessException(
          PaperErrorCode.PAPER_ENDS_BEFORE_IT_BEGINS, "The last day is before the first one");
    }
  }

  /** The paper that ends last is current, so a failed one must not end after a good one. */
  private static void checkFailedInspection(final PaperDetailsDO details) {
    final InspectionDO inspection = details.inspection();
    if (inspection != null
        && inspection.result() == InspectionResult.FAILED
        && !details.validUntil().equals(details.validFrom())) {
      throw new BusinessException(
          PaperErrorCode.FAILED_INSPECTION_ENDS_THE_SAME_DAY,
          "A failed inspection ends on the day it was done");
    }
  }

  private static void checkCalendar(final String field, final LocalDate day) {
    if (day.isBefore(EARLIEST) || day.isAfter(LATEST)) {
      throw new InvalidFieldException(field, "must be from " + EARLIEST + " to " + LATEST);
    }
  }
}
