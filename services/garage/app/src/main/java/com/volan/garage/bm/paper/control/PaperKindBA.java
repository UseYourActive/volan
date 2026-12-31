package com.volan.garage.bm.paper.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.VignetteDO;
import com.volan.garage.bm.paper.entity.VignetteSort;
import jakarta.enterprise.context.ApplicationScoped;

/** What a paper may say because of its kind. The fields are named as in the contract. */
@ApplicationScoped
public class PaperKindBA {

  public void check(final PaperDetailsDO details) {
    final PaperKind kind = details.kind();
    checkBelongs("insurance", details.insurance(), PaperKind.INSURANCE, kind);
    checkBelongs("inspection", details.inspection(), PaperKind.INSPECTION, kind);
    checkBelongs("vignette", details.vignette(), PaperKind.VIGNETTE, kind);
    checkBelongs("tax", details.tax(), PaperKind.TAX, kind);
    checkStart(details.vignette());
  }

  private static void checkBelongs(
      final String field, final Object said, final PaperKind itsKind, final PaperKind kind) {
    if (said != null && itsKind != kind) {
      throw new InvalidFieldException(field, "is only for the kind " + itsKind);
    }
  }

  private static void checkStart(final VignetteDO vignette) {
    if (vignette != null && vignette.startsAt() != null && vignette.sort() != VignetteSort.DAY) {
      throw new InvalidFieldException("startsAt", "is only for the sort " + VignetteSort.DAY);
    }
  }
}
