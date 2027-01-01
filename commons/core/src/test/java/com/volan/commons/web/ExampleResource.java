package com.volan.commons.web;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.volan.commons.error.BusinessException;
import com.volan.commons.error.ConflictException;
import com.volan.commons.error.ErrorCode;
import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.NotAllowedException;
import com.volan.commons.error.NotFoundException;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.error.TooLargeException;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.validation.constraints.Min;
import jakarta.ws.rs.ClientErrorException;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.QueryParam;
import java.io.IOException;

/** One address for each kind of ending. Only the tests of this library use it. */
@Path("/example")
public class ExampleResource {

  enum Code implements ErrorCode {
    EXAMPLE
  }

  @GET
  @PermitAll
  @Path("/fails")
  public String fail(@QueryParam("with") final String with) {
    throw switch (with) {
      case "business" -> new BusinessException(Code.EXAMPLE, "refused");
      case "notAllowed" -> new NotAllowedException(Code.EXAMPLE, "not yours");
      case "notFound" -> new NotFoundException(Code.EXAMPLE, "not there");
      case "conflict" -> new ConflictException(Code.EXAMPLE, "not now");
      case "field" -> new InvalidFieldException("size", "at most 5 today");
      case "tooLarge" -> new TooLargeException("at most 5 bytes");
      case "tooLargeForTheFramework" -> new ClientErrorException(413);
      case "system" -> new SystemUnavailableException("partner", new IOException("secret host"));
      default -> new IllegalStateException("secret detail");
    };
  }

  @GET
  @PermitAll
  @Path("/validated")
  public int validated(@QueryParam("size") @Min(1) final int size) {
    return size;
  }

  /** Made like the enums that are generated from a contract. */
  enum Colour {
    RED;

    @JsonCreator
    static Colour fromValue(final String value) {
      if (!"RED".equals(value)) {
        throw new IllegalArgumentException("Unexpected value '" + value + "'");
      }
      return RED;
    }
  }

  record Wish(@JsonProperty(required = true) String product, int amount, Colour colour) {}

  @POST
  @PermitAll
  @Path("/wishes")
  public String wish(final Wish wish) {
    return wish.product();
  }

  @GET
  @Audited
  @RolesAllowed("customer")
  @Path("/customers")
  public String customers() {
    return RequestId.current();
  }

  @GET
  @Audited
  @RolesAllowed("customer")
  @Path("/customers/{name}")
  public String customer(@PathParam("name") final String name) {
    return "one";
  }

  @GET
  @RolesAllowed("admin")
  @Path("/admins")
  public String admins() {
    return "admins";
  }

  @GET
  @Path("/forgotten")
  public String forgotten() {
    return "nobody named a role here";
  }
}
