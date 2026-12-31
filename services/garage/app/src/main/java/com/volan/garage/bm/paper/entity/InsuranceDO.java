package com.volan.garage.bm.paper.entity;

/**
 * What only an insurance has. Both can be null, and neither goes into the log.
 *
 * @param policyNumber with it somebody could ask the insurer about the owner
 */
public record InsuranceDO(String insurer, String policyNumber) {

  public InsuranceDO {
    insurer = PaperDetailsDO.withoutSpacesAround(insurer);
    policyNumber = PaperDetailsDO.withoutSpacesAround(policyNumber);
  }

  boolean saysNothing() {
    return insurer == null && policyNumber == null;
  }
}
