package com.volan.garage.bm.proposal.control;

import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.stream.IntStream;

/**
 * An insurance is for one year. Its parts are the usual ones: the contract with the insurer
 * decides.
 */
@ApplicationScoped
public class InsuranceProposalBA {

  private static final int MONTHS = 12;

  public ProposalDO propose(final LocalDate from, final int parts) {
    final int between = MONTHS / parts;
    // Each counted from the first day: from one part to the next, the 31st would become the 30th
    // for good.
    final var payments =
        IntStream.range(0, parts).mapToObj(part -> from.plusMonths((long) part * between)).toList();
    return ProposalDO.of(PeriodDO.ofMonths(from, MONTHS)).withPayments(payments);
  }
}
