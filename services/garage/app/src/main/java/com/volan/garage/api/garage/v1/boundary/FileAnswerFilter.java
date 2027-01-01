package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.attachment.entity.ContentDO;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.ext.Provider;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * The headers of a file: a browser saves it as what it is, never shows it as something else, and
 * nobody on the way keeps a copy. A filter, because the framework would choose the first type of
 * the contract for every file.
 */
@Provider
public class FileAnswerFilter implements ContainerResponseFilter {

  @Override
  public void filter(
      final ContainerRequestContext request, final ContainerResponseContext response) {
    if (response.getEntity() instanceof final FileAnswer file) {
      final ContentDO content = file.content();
      final var headers = response.getHeaders();
      headers.putSingle(HttpHeaders.CONTENT_TYPE, content.kind().mediaType());
      headers.putSingle(HttpHeaders.CONTENT_DISPOSITION, disposition(content.name()));
      headers.putSingle("X-Content-Type-Options", "nosniff");
      headers.putSingle(HttpHeaders.CACHE_CONTROL, "private, no-store");
    }
  }

  /** Twice, because old programs know only the first form, which has no letters besides ASCII. */
  static String disposition(final String name) {
    return "attachment; filename=\"%s\"; filename*=UTF-8''%s"
        .formatted(
            name.replaceAll("[^A-Za-z0-9._ -]", "_"),
            URLEncoder.encode(name, StandardCharsets.UTF_8)
                .replace("+", "%20")
                .replace("*", "%2A"));
  }
}
