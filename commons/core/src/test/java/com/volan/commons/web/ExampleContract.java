package com.volan.commons.web;

import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;

/** Looks like an interface made from a contract: it knows nothing of our annotations. */
@Path("/example-contract")
public interface ExampleContract {

  @POST
  String create();
}
