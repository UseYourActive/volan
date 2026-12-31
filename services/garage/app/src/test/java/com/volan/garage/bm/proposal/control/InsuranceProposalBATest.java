package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import java.time.LocalDate;
import java.util.Arrays;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class InsuranceProposalBATest {

  @ParameterizedTest
  @CsvSource({
    "2027-01-31, 1, 2028-01-30, 2027-01-31",
    "2027-01-31, 2, 2028-01-30, 2027-01-31 2027-07-31",
    "2027-01-31, 4, 2028-01-30, 2027-01-31 2027-04-30 2027-07-31 2027-10-31",
    "2028-02-29, 4, 2029-02-28, 2028-02-29 2028-05-29 2028-08-29 2028-11-29"
  })
  void itEndsAfterAYearAndEachPartIsCountedFromTheFirstDay(
      final LocalDate from, final int parts, final LocalDate last, final String payments) {
    final ProposalDO proposal = new InsuranceProposalBA().propose(from, parts);

    assertThat(proposal)
        .isEqualTo(
            ProposalDO.of(new PeriodDO(from, last))
                .withPayments(Arrays.stream(payments.split(" ")).map(LocalDate::parse).toList()));
  }
}
