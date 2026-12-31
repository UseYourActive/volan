package com.volan.commons.web;

import jakarta.annotation.Priority;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.container.ResourceInfo;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

/** Puts the code of {@link Status} on a successful answer. */
@Provider
@Priority(100)
public class StatusFilter implements ContainerResponseFilter {

  private final ResourceInfo info;

  public StatusFilter(@Context final ResourceInfo info) {
    this.info = info;
  }

  @Override
  public void filter(
      final ContainerRequestContext request, final ContainerResponseContext response) {
    if (response.getStatusInfo().getFamily() == Response.Status.Family.SUCCESSFUL) {
      ResourceAnnotations.find(info, Status.class)
          .ifPresent(status -> response.setStatus(status.value()));
    }
  }
}
