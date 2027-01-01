package com.volan.garage.testing;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.yaml.snakeyaml.Yaml;

/** What the contract offers, read from its file. */
public final class ContractOperations {

  private static final Path CONTRACT =
      Path.of("..", "api-management", "offered", "garage-v1", "openapi.yaml");
  private static final Set<String> METHODS =
      Set.of("get", "put", "post", "delete", "patch", "head", "options", "trace");

  private ContractOperations() {}

  public static String contract() {
    try {
      return Files.readString(CONTRACT);
    } catch (final IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** The operationId of every operation with {carId} in its path. */
  public static Set<String> ofACar(final String contract) {
    final Map<String, Map<String, Map<String, Map<String, Object>>>> root =
        new Yaml().load(contract);
    final Set<String> found = new TreeSet<>();
    root.get("paths")
        .forEach(
            (path, methods) -> {
              if (path.contains("{carId}")) {
                methods.keySet().stream()
                    .filter(METHODS::contains)
                    .map(method -> name(path, method, methods.get(method)))
                    .forEach(found::add);
              }
            });
    return found;
  }

  private static String name(
      final String path, final String method, final Map<String, Object> operation) {
    return operation.getOrDefault("operationId", method + " " + path).toString();
  }
}
