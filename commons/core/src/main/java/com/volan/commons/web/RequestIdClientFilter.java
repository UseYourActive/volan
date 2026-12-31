package com.volan.commons.web;

import jakarta.ws.rs.client.ClientRequestContext;
import jakarta.ws.rs.client.ClientRequestFilter;

/** Passes the request number on. Name it with @RegisterProvider at the client of a system. */
public class RequestIdClientFilter implements ClientRequestFilter {

  @Override
  public void filter(final ClientRequestContext request) {
    final String id = RequestId.current();
    if (id != null) {
      request.getHeaders().putSingle(RequestId.HEADER, id);
    }
  }
}
