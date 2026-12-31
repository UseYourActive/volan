package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import java.time.LocalDate;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class InspectionProposalBATest {

  @ParameterizedTest
  @CsvSource({
    "2027-11-10, PASSED, 2024, 2029-11-09",
    "2027-01-01, PASSED, 2024, 2028-12-31",
    "2027-12-31, PASSED, 2024, 2029-12-30",
    "2028-01-01, PASSED, 2024, 2028-12-31",
    "2027-11-10, PASSED, 2023, 2028-11-09",
    "2027-11-10, PASSED, 2028, 2029-11-09",
    "2027-11-10, PASSED,     , 2028-11-09",
    "2027-11-10, FAILED, 2024, 2027-11-10",
    "2027-11-10, FAILED,     , 2027-11-10",
    "2026-05-20, NOT_YET_INSPECTED, 2026, 2029-05-19",
    "2026-05-20, NOT_YET_INSPECTED,     , 2029-05-19"
  })
  void itEndsAsTheResultAndTheYearOfTheCarSay(
      final LocalDate from,
      final InspectionResult result,
      final Integer carYear,
      final LocalDate last) {
    assertThat(new InspectionProposalBA().propose(from, result, carYear))
        .isEqualTo(ProposalDO.of(new PeriodDO(from, last)));
  }
}
