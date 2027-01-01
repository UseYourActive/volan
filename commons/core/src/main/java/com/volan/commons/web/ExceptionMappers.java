package com.volan.commons.web;

import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.exc.MismatchedInputException;
import com.fasterxml.jackson.databind.exc.ValueInstantiationException;
import com.volan.commons.error.BusinessException;
import com.volan.commons.error.ConflictException;
import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.NotAllowedException;
import com.volan.commons.error.NotFoundException;
import com.volan.commons.error.Problem;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.error.TooLargeException;
import io.quarkus.security.AuthenticationFailedException;
import io.quarkus.security.ForbiddenException;
import io.quarkus.security.UnauthorizedException;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.jboss.logging.Logger;

/** The one place that turns an exception into an answer. */
public final class ExceptionMappers {

  private static final Logger LOG = Logger.getLogger(ExceptionMappers.class);

  private static final String BREAKS_THE_CONTRACT = "The request breaks the contract.";
  private static final int UNPROCESSABLE = 422;
  private static final int TOO_LARGE = Response.Status.REQUEST_ENTITY_TOO_LARGE.getStatusCode();
  private static final int RETRY_AFTER_SECONDS = 10;

  private ExceptionMappers() {}

  private static Response.ResponseBuilder problem(
      final int status, final String code, final String detail, final List<Problem.Field> errors) {
    final Response.Status known = Response.Status.fromStatusCode(status);
    final String title = known == null ? "Error" : known.getReasonPhrase();
    return Response.status(status)
        .type(Problem.MEDIA_TYPE)
        .entity(new Problem(title, status, code, detail, RequestId.current(), errors));
  }

  private static Response.ResponseBuilder problem(
      final int status, final String code, final String detail) {
    return problem(status, code, detail, List.of());
  }

  @Provider
  public static class OnBusiness implements ExceptionMapper<BusinessException> {
    @Override
    public Response toResponse(final BusinessException e) {
      LOG.infof("Refused with %s: %s", e.code().name(), e.getMessage());
      final int status =
          switch (e) {
            case final NotAllowedException _ -> Response.Status.FORBIDDEN.getStatusCode();
            case final NotFoundException _ -> Response.Status.NOT_FOUND.getStatusCode();
            case final ConflictException _ -> Response.Status.CONFLICT.getStatusCode();
            case final TooLargeException _ -> TOO_LARGE;
            default -> UNPROCESSABLE;
          };
      return problem(status, e.code().name(), e.getMessage()).build();
    }
  }

  /** Nearer than the one for every refusal, so it is asked first. */
  @Provider
  public static class OnInvalidField implements ExceptionMapper<InvalidFieldException> {
    @Override
    public Response toResponse(final InvalidFieldException e) {
      final var errors = List.of(new Problem.Field(e.field(), e.getMessage()));
      return problem(400, e.code().name(), BREAKS_THE_CONTRACT, errors).build();
    }
  }

  @Provider
  public static class OnSystemUnavailable implements ExceptionMapper<SystemUnavailableException> {
    @Override
    public Response toResponse(final SystemUnavailableException e) {
      LOG.errorf(e, "No usable answer from %s", e.system());
      return problem(503, "SYSTEM_UNAVAILABLE", "Another system does not answer. Try again later.")
          .header(HttpHeaders.RETRY_AFTER, RETRY_AFTER_SECONDS)
          .build();
    }
  }

  @Provider
  public static class OnInvalid implements ExceptionMapper<ConstraintViolationException> {
    @Override
    public Response toResponse(final ConstraintViolationException e) {
      final List<Problem.Field> errors =
          e.getConstraintViolations().stream()
              .map(v -> new Problem.Field(lastPart(v), v.getMessage()))
              .sorted(Comparator.comparing(Problem.Field::field))
              .toList();
      return problem(400, "INVALID_REQUEST", BREAKS_THE_CONTRACT, errors).build();
    }

    private static String lastPart(final ConstraintViolation<?> violation) {
      String name = "";
      for (final Path.Node node : violation.getPropertyPath()) {
        name = node.getName() == null ? name : node.getName();
      }
      return name;
    }
  }

  /**
   * JSON that does not fit the contract, for example without a field that must be there. Without
   * this the framework answers with an empty 400.
   */
  @Provider
  public static class OnUnfitting implements ExceptionMapper<MismatchedInputException> {
    @Override
    public Response toResponse(final MismatchedInputException e) {
      return unfitting(e);
    }
  }

  private static Response unfitting(final JsonMappingException e) {
    final List<Problem.Field> errors =
        e.getPath().stream()
            .map(JsonMappingException.Reference::getFieldName)
            .filter(Objects::nonNull)
            .reduce((_, last) -> last)
            .map(field -> List.of(new Problem.Field(field, "does not fit the contract")))
            .orElse(List.of());
    return problem(400, "INVALID_REQUEST", BREAKS_THE_CONTRACT, errors).build();
  }

  @Provider
  public static class OnUnauthorized implements ExceptionMapper<UnauthorizedException> {
    @Override
    public Response toResponse(final UnauthorizedException e) {
      return signIn();
    }
  }

  @Provider
  public static class OnBadToken implements ExceptionMapper<AuthenticationFailedException> {
    @Override
    public Response toResponse(final AuthenticationFailedException e) {
      LOG.infof("A token was refused: %s", e.getMessage());
      return signIn();
    }
  }

  private static Response signIn() {
    return problem(401, "NOT_SIGNED_IN", "A valid token is needed.")
        .header(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
        .build();
  }

  @Provider
  public static class OnForbidden implements ExceptionMapper<ForbiddenException> {
    @Override
    public Response toResponse(final ForbiddenException e) {
      // The missing role goes to the log only: outside it would help an attacker.
      LOG.warnf("Access was refused: %s", e.getMessage());
      return problem(403, "NOT_ALLOWED", "This is not allowed.").build();
    }
  }

  /** Unknown addresses, unreadable bodies and other faults of the call itself. */
  @Provider
  public static class OnHttp implements ExceptionMapper<WebApplicationException> {
    @Override
    public Response toResponse(final WebApplicationException e) {
      final int status = e.getResponse().getStatus();
      if (status >= 500) {
        return unexpected(e);
      }
      // A word that an enum of the contract does not have: the framework hides it in here.
      if (e.getCause() instanceof final ValueInstantiationException unknownWord) {
        return unfitting(unknownWord);
      }
      // The same word, whether the framework or a rule of ours stops reading.
      final String code = status == TOO_LARGE ? "TOO_LARGE" : "HTTP_" + status;
      return problem(status, code, "The request cannot be handled.").build();
    }
  }

  @Provider
  public static class OnAnythingElse implements ExceptionMapper<Throwable> {
    @Override
    public Response toResponse(final Throwable e) {
      return unexpected(e);
    }
  }

  private static Response unexpected(final Throwable e) {
    LOG.error("Unexpected fault", e);
    return problem(500, "UNEXPECTED", "Something went wrong here. The request number helps us.")
        .build();
  }
}
