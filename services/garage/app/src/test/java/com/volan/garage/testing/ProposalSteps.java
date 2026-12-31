package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** How people ask in the tests what the rules say about a new paper. */
public final class ProposalSteps {

  private ProposalSteps() {}

  /**
   * @param query such as "?kind=TAX&from=2027-03-10"
   */
  public static ValidatableResponse askProposal(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(CARS + "/" + carId + "/paper-proposal" + query).then();
  }
}
