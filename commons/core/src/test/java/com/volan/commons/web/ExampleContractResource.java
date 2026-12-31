package com.volan.commons.web;

import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;

@Path("/example-contract")
@RolesAllowed("customer")
public class ExampleContractResource implements ExampleContract {

  @Override
  @Audited
  @Status(201)
  public String create() {
    return "created";
  }
}
