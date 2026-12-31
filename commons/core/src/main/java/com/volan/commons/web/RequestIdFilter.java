package com.volan.commons.web;

import jakarta.annotation.Priority;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.container.PreMatching;
import jakarta.ws.rs.ext.Provider;

/** Gives every request its number before anything else can fail, and tells it to the caller. */
@Provider
@PreMatching
@Priority(1)
public class RequestIdFilter implements ContainerRequestFilter, ContainerResponseFilter {

  private static final String PROPERTY = RequestIdFilter.class.getName();

  @Override
  public void filter(final ContainerRequestContext request) {
    request.setProperty(PROPERTY, RequestId.start(request.getHeaderString(RequestId.HEADER)));
  }

  @Override
  public void filter(
      final ContainerRequestContext request, final ContainerResponseContext response) {
    final Object id = request.getProperty(PROPERTY);
    if (id != null) {
      response.getHeaders().putSingle(RequestId.HEADER, id);
    }
  }
}
