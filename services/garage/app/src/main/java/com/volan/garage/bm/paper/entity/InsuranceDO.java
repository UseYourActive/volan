package com.volan.garage.bm.paper.entity;

import java.util.List;

/**
 * What only an insurance has. Insurer and number can be null, and neither goes into the log.
 *
 * @param policyNumber with it somebody could ask the insurer about the owner
 * @param payments the parts it is paid in, empty when nobody says them
 */
public record InsuranceDO(String insurer, String policyNumber, List<PaymentDO> payments) {

  public InsuranceDO {
    insurer = PaperDetailsDO.withoutSpacesAround(insurer);
    policyNumber = PaperDetailsDO.withoutSpacesAround(policyNumber);
    payments = List.copyOf(payments);
  }

  boolean saysNothing() {
    return insurer == null && policyNumber == null && payments.isEmpty();
  }
}
