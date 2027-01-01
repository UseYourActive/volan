package com.volan.garage.bm.paper.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class PaperDetailsDOTest {

  private static final LocalDate DAY = LocalDate.of(2026, 4, 1);

  @Test
  void textsLoseOnlyTheSpacesAtTheirEnds() {
    final String typed = "  Made  up ";
    final String kept = "Made  up";

    assertThat(insured(PaperKind.INSURANCE, typed, null).note()).isEqualTo(kept);
    assertThat(new InsuranceDO(typed, typed, List.of()))
        .isEqualTo(new InsuranceDO(kept, kept, List.of()));
    assertThat(new InspectionDO(InspectionResult.PASSED, null, typed).station()).isEqualTo(kept);
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   "})
  void anInsuranceThatSaysNothingIsAbsent(final String typed) {
    final PaperDetailsDO details = insured(PaperKind.INSURANCE, typed, typed);

    assertThat(details.note()).isNull();
    assertThat(details.insurance()).isNull();
  }

  @ParameterizedTest
  @CsvSource({"Made-up insurer,", ", MADE-UP-1", "Made-up insurer, MADE-UP-1"})
  void anInsuranceThatSaysSomethingStays(final String insurer, final String policyNumber) {
    assertThat(insured(PaperKind.INSURANCE, insurer, policyNumber).insurance())
        .isEqualTo(new InsuranceDO(insurer, policyNumber, List.of()));
  }

  @Test
  void anEmptyInsuranceOfAnotherKindStaysSoItCanBeRefused() {
    assertThat(insured(PaperKind.TAX, null, null).insurance()).isNotNull();
  }

  /** The insurer is the note too. */
  private static PaperDetailsDO insured(
      final PaperKind kind, final String insurer, final String policyNumber) {
    return new PaperDetailsDO(
        kind,
        DAY,
        DAY,
        null,
        insurer,
        new InsuranceDO(insurer, policyNumber, List.of()),
        null,
        null,
        null);
  }
}
