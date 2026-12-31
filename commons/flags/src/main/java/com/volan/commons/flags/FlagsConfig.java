package com.volan.commons.flags;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;

@ConfigMapping(prefix = "volan.flags")
public interface FlagsConfig {

  /**
   * The file from the repository feature-flags. Without it every flag has the value in the code.
   */
  Optional<Path> file();

  /** How often the file is looked at. A switch works this long after the file has changed. */
  @WithDefault("5S")
  Duration lookEvery();
}
