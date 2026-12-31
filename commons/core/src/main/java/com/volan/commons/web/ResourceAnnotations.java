package com.volan.commons.web;

import jakarta.ws.rs.container.ResourceInfo;
import java.lang.annotation.Annotation;
import java.lang.reflect.Method;
import java.util.Optional;

/**
 * Finds an annotation of our own on a Resource. The framework looks only at the generated interface
 * of a method and would not see it, without telling anybody.
 */
final class ResourceAnnotations {

  private ResourceAnnotations() {}

  static <A extends Annotation> Optional<A> find(final ResourceInfo info, final Class<A> type) {
    if (info.getResourceMethod() == null) {
      return Optional.empty();
    }
    final Method declared = info.getResourceMethod();
    try {
      final Method method =
          info.getResourceClass().getMethod(declared.getName(), declared.getParameterTypes());
      return Optional.ofNullable(method.getAnnotation(type))
          .or(() -> Optional.ofNullable(info.getResourceClass().getAnnotation(type)));
    } catch (final NoSuchMethodException e) {
      throw new IllegalStateException(e);
    }
  }
}
