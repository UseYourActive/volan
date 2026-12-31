package com.volan.garage.bm.proposal.control;

import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;

/**
 * Until when an inspection is good. By law a car goes before the end of the third and of the fifth
 * year after its first registration, then every year. Volan knows only the year of the car, so this
 * is meant to be too early rather than too late.
 */
@ApplicationScoped
public class InspectionProposalBA {

  private static final int MONTHS_OF_A_YEAR = 12;
  private static final int MONTHS_UNTIL_THE_FIRST = 36;
  private static final int MONTHS_UNTIL_THE_SECOND = 24;
  private static final int YEARS_UNTIL_THE_FIRST = 3;

  /**
   * @param from the day it was done, or of the first registration when there was none yet
   * @param carYear null when nobody knows it
   */
  public ProposalDO propose(
      final LocalDate from, final InspectionResult result, final Integer carYear) {
    return ProposalDO.of(
        switch (result) {
          case PASSED ->
              PeriodDO.ofMonths(
                  from, isTheFirst(from, carYear) ? MONTHS_UNTIL_THE_SECOND : MONTHS_OF_A_YEAR);
          case FAILED -> new PeriodDO(from, from);
          case NOT_YET_INSPECTED -> PeriodDO.ofMonths(from, MONTHS_UNTIL_THE_FIRST);
        });
  }

  private static boolean isTheFirst(final LocalDate from, final Integer carYear) {
    return carYear != null && from.getYear() - carYear <= YEARS_UNTIL_THE_FIRST;
  }
}
