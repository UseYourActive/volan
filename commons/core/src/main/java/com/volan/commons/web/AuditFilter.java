package com.volan.commons.web;

import jakarta.annotation.Priority;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.container.ResourceInfo;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.ext.Provider;
import java.security.Principal;
import org.jboss.logging.Logger;

/**
 * Writes the audit line. Answer filters run from the highest priority to the lowest, so the lowest
 * one sees the final status.
 */
@Provider
@Priority(1)
public class AuditFilter implements ContainerResponseFilter {

  public static final String LOG_NAME = "audit";

  private static final Logger LOG = Logger.getLogger(LOG_NAME);

  private final ResourceInfo info;

  public AuditFilter(@Context final ResourceInfo info) {
    this.info = info;
  }

  @Override
  public void filter(
      final ContainerRequestContext request, final ContainerResponseContext response) {
    if (ResourceAnnotations.find(info, Audited.class).isEmpty()) {
      return;
    }
    final Principal user = request.getSecurityContext().getUserPrincipal();
    LOG.infof(
        "user=%s action=%s path=/%s status=%d",
        user == null ? "-" : oneLine(user.getName()),
        request.getMethod(),
        oneLine(request.getUriInfo().getPath().replaceFirst("^/", "")),
        response.getStatus());
  }

  /** A line break in an address would let a caller write audit lines of their own. */
  private static String oneLine(final String text) {
    return text.replaceAll("[\n\r]", "_");
  }
}
