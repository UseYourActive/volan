package com.volan.garage.bm.fill.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;

@ConfigMapping(prefix = "fills")
public interface FillsConfig {

  /** Whose calendar says which day is today. */
  ZoneId timeZone();
}
