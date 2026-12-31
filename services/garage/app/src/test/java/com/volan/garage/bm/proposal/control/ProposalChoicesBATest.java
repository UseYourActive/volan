package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.ProposalRequestDO;
import java.time.LocalDate;
import java.time.LocalTime;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ProposalChoicesBATest {

  private static final LocalDate DAY = LocalDate.of(2027, 3, 10);

  private final ProposalChoicesBA choices = new ProposalChoicesBA();

  @ParameterizedTest
  @CsvSource({
    "INSURANCE, , , , ",
    "INSURANCE, , , , 1",
    "INSURANCE, , , , 2",
    "INSURANCE, , , , 4",
    "TAX, , , , ",
    "TAX, , , , 1",
    "TAX, , , , 2",
    "VIGNETTE, WEEK, , , ",
    "VIGNETTE, DAY, , , ",
    "VIGNETTE, DAY, 14:00, , ",
    "INSPECTION, , , PASSED, "
  })
  void whatBelongsToTheKindIsAccepted(
      final PaperKind kind,
      final VignetteSort sort,
      final LocalTime startsAt,
      final InspectionResult result,
      final Integer parts) {
    final var request = new ProposalRequestDO(kind, DAY, sort, startsAt, result, parts);

    assertThatCode(() -> choices.check(request)).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @CsvSource({
    "VIGNETTE, , , , , sort",
    "VIGNETTE, WEEK, 14:00, , , startsAt",
    "VIGNETTE, WEEK, , PASSED, , result",
    "VIGNETTE, WEEK, , , 1, parts",
    "INSPECTION, , , , , result",
    "INSPECTION, WEEK, , PASSED, , sort",
    "INSPECTION, , 14:00, PASSED, , startsAt",
    "INSPECTION, , , PASSED, 1, parts",
    "INSURANCE, , , , 0, parts",
    "INSURANCE, , , , 3, parts",
    "INSURANCE, , , , 5, parts",
    "INSURANCE, WEEK, , , , sort",
    "INSURANCE, , 14:00, , , startsAt",
    "INSURANCE, , , PASSED, , result",
    "TAX, , , , 0, parts",
    "TAX, , , , 3, parts",
    "TAX, , , , 4, parts",
    "TAX, WEEK, , , , sort",
    "TAX, , 14:00, , , startsAt",
    "TAX, , , PASSED, , result"
  })
  void whatIsMissingOrBelongsToAnotherKindIsRefusedByName(
      final PaperKind kind,
      final VignetteSort sort,
      final LocalTime startsAt,
      final InspectionResult result,
      final Integer parts,
      final String field) {
    assertThat(refusedField(new ProposalRequestDO(kind, DAY, sort, startsAt, result, parts)))
        .isEqualTo(field);
  }

  @ParameterizedTest
  @ValueSource(strings = {"1899-12-31", "9997-01-01"})
  void aDayOutsideOfTheCalendarIsRefused(final LocalDate from) {
    assertThat(refusedField(insuranceFrom(from))).isEqualTo("from");
  }

  @ParameterizedTest
  @ValueSource(strings = {"1900-01-01", "9996-12-31"})
  void theFirstAndTheLastDayOfTheCalendarAreAccepted(final LocalDate from) {
    assertThatCode(() -> choices.check(insuranceFrom(from))).doesNotThrowAnyException();
  }

  private static ProposalRequestDO insuranceFrom(final LocalDate from) {
    return new ProposalRequestDO(PaperKind.INSURANCE, from, null, null, null, null);
  }

  private String refusedField(final ProposalRequestDO request) {
    return catchThrowableOfType(InvalidFieldException.class, () -> choices.check(request)).field();
  }
}
