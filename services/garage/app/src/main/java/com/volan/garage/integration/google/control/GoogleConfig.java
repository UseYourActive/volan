package com.volan.garage.integration.google.control;

import io.smallrye.config.ConfigMapping;
import java.net.URI;
import java.nio.file.Path;

@ConfigMapping(prefix = "google.messages")
public interface GoogleConfig {

  /** The file Google made for the service account. It may be missing; then nothing is sent. */
  Path keyFile();

  URI address();
}
