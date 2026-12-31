package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.insurer.boundary.InsurerBF;
import com.volan.garage.generated.contract.garage.v1.InsurersApi;
import com.volan.garage.generated.contract.garage.v1.model.InsurerList;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/insurers")
@RolesAllowed("member")
public class InsurerResource implements InsurersApi {

  private final InsurerBF insurers;
  private final HttpServerResponse response;

  public InsurerResource(final InsurerBF insurers, final HttpServerResponse response) {
    this.insurers = insurers;
    this.response = response;
  }

  @Override
  public InsurerList listInsurers() {
    response.putHeader(HttpHeaders.CACHE_CONTROL, MakeResource.FOR_AN_HOUR);
    return new InsurerList().insurers(insurers.list());
  }
}
