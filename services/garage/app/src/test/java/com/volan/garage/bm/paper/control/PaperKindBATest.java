package com.volan.garage.bm.paper.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.InspectionDO;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.InsuranceDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.TaxDO;
import com.volan.garage.bm.paper.entity.VignetteDO;
import com.volan.garage.bm.paper.entity.VignetteSort;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class PaperKindBATest {

  private static final LocalDate DAY = LocalDate.of(2026, 4, 1);

  private final PaperKindBA kinds = new PaperKindBA();

  @ParameterizedTest
  @EnumSource
  void aPaperMayLeaveOutWhatOnlyItsKindHas(final PaperKind kind) {
    assertThatCode(() -> kinds.check(paper(kind, null))).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @CsvSource({
    "INSURANCE, insurance",
    "INSPECTION, inspection",
    "VIGNETTE, vignette",
    "TAX, tax",
  })
  void whatOnlyOneKindHasIsRefusedForEveryOther(final PaperKind its, final String field) {
    for (final PaperKind kind : PaperKind.values()) {
      if (kind == its) {
        assertThatCode(() -> kinds.check(paper(kind, its))).doesNotThrowAnyException();
      } else {
        assertThat(refusedField(paper(kind, its))).isEqualTo(field);
      }
    }
  }

  @ParameterizedTest
  @EnumSource
  void onlyAVignetteForOneDayHasATime(final VignetteSort sort) {
    final PaperDetailsDO timed = vignette(new VignetteDO(sort, LocalTime.of(9, 30)));

    assertThatCode(() -> kinds.check(vignette(new VignetteDO(sort, null))))
        .doesNotThrowAnyException();
    if (sort == VignetteSort.DAY) {
      assertThatCode(() -> kinds.check(timed)).doesNotThrowAnyException();
    } else {
      assertThat(refusedField(timed)).isEqualTo("startsAt");
    }
  }

  private String refusedField(final PaperDetailsDO details) {
    return catchThrowableOfType(InvalidFieldException.class, () -> kinds.check(details)).field();
  }

  /**
   * @param said the kind whose object is there, null for none
   */
  private static PaperDetailsDO paper(final PaperKind kind, final PaperKind said) {
    return new PaperDetailsDO(
        kind,
        DAY,
        DAY,
        null,
        null,
        said == PaperKind.INSURANCE ? new InsuranceDO(null, null, List.of()) : null,
        said == PaperKind.INSPECTION ? new InspectionDO(InspectionResult.PASSED, null, null) : null,
        said == PaperKind.VIGNETTE ? new VignetteDO(VignetteSort.DAY, null) : null,
        said == PaperKind.TAX ? new TaxDO(2026, List.of()) : null);
  }

  private static PaperDetailsDO vignette(final VignetteDO vignette) {
    return new PaperDetailsDO(PaperKind.VIGNETTE, DAY, DAY, null, null, null, null, vignette, null);
  }
}
