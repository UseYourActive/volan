package com.volan.garage.bm.paper.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.volan.commons.error.BusinessException;
import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.InspectionDO;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperErrorCode;
import com.volan.garage.bm.paper.entity.PaperKind;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

class PaperDaysBATest {

  private static final LocalDate DONE = LocalDate.of(2026, 12, 1);

  private final PaperDaysBA days = new PaperDaysBA();

  @ParameterizedTest
  @EnumSource
  void everyInspectionMayEndOnTheDayItWasDone(final InspectionResult result) {
    assertThatCode(() -> days.check(inspected(result, DONE))).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(ints = {-1, 1, 365})
  void aFailedInspectionEndsOnNoOtherDay(final int later) {
    final PaperDetailsDO failed = inspected(InspectionResult.FAILED, DONE.plusDays(later));

    assertThat(catchThrowableOfType(BusinessException.class, () -> days.check(failed)).code())
        .isEqualTo(PaperErrorCode.FAILED_INSPECTION_ENDS_THE_SAME_DAY);
  }

  @ParameterizedTest
  @EnumSource(mode = EnumSource.Mode.EXCLUDE, names = "FAILED")
  void theOthersEndLaterButNotBefore(final InspectionResult result) {
    assertThatCode(() -> days.check(inspected(result, DONE.plusDays(1))))
        .doesNotThrowAnyException();

    final PaperDetailsDO wrong = inspected(result, DONE.minusDays(1));
    assertThat(catchThrowableOfType(BusinessException.class, () -> days.check(wrong)).code())
        .isEqualTo(PaperErrorCode.PAPER_ENDS_BEFORE_IT_BEGINS);
  }

  @Test
  void anInspectionWithoutAResultMayEndLater() {
    final PaperDetailsDO unknown =
        new PaperDetailsDO(
            PaperKind.INSPECTION, DONE, DONE.plusYears(1), null, null, null, null, null, null);

    assertThatCode(() -> days.check(unknown)).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @CsvSource({
    "1899-12-31, 2026-12-01, validFrom",
    "+10000-01-01, 2026-12-01, validFrom",
    "2026-12-01, 1899-12-31, validUntil",
    "2026-12-01, +10000-01-01, validUntil",
  })
  void aDayOutsideTheCalendarIsRefused(
      final LocalDate from, final LocalDate until, final String field) {
    final PaperDetailsDO wrong = tax(from, until);

    assertThat(catchThrowableOfType(InvalidFieldException.class, () -> days.check(wrong)).field())
        .isEqualTo(field);
  }

  @Test
  void theFirstAndTheLastDayOfTheCalendarAreGood() {
    final PaperDetailsDO longest = tax(LocalDate.of(1900, 1, 1), LocalDate.of(9999, 12, 31));

    assertThatCode(() -> days.check(longest)).doesNotThrowAnyException();
  }

  private static PaperDetailsDO tax(final LocalDate from, final LocalDate until) {
    return new PaperDetailsDO(PaperKind.TAX, from, until, null, null, null, null, null, null);
  }

  private static PaperDetailsDO inspected(final InspectionResult result, final LocalDate until) {
    return new PaperDetailsDO(
        PaperKind.INSPECTION,
        DONE,
        until,
        null,
        null,
        null,
        new InspectionDO(result, null, null),
        null,
        null);
  }
}
