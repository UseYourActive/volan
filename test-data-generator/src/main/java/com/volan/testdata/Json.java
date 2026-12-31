package com.volan.testdata;

import java.lang.reflect.InvocationTargetException;
import java.util.Arrays;
import java.util.Collection;
import java.util.stream.Collectors;

/**
 * Writes our records as JSON. A library for it would meet another version of itself in a service.
 */
final class Json {

  private Json() {}

  static String of(final Object value) {
    return switch (value) {
      case null -> "null";
      case Number n -> n.toString();
      case Boolean b -> b.toString();
      case Collection<?> all ->
          all.stream().map(Json::of).collect(Collectors.joining(",", "[", "]"));
      case Record r -> fields(r);
      default -> text(value.toString());
    };
  }

  private static String fields(final Record value) {
    return Arrays.stream(value.getClass().getRecordComponents())
        .map(
            c -> {
              try {
                return text(c.getName()) + ":" + of(c.getAccessor().invoke(value));
              } catch (final IllegalAccessException | InvocationTargetException e) {
                throw new IllegalStateException(e);
              }
            })
        .collect(Collectors.joining(",", "{", "}"));
  }

  private static String text(final String value) {
    return value
        .chars()
        .mapToObj(
            c ->
                switch (c) {
                  case '"' -> "\\\"";
                  case '\\' -> "\\\\";
                  default -> c < ' ' ? "\\u%04x".formatted(c) : String.valueOf((char) c);
                })
        .collect(Collectors.joining("", "\"", "\""));
  }
}
