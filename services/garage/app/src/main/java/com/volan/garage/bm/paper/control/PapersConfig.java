package com.volan.garage.bm.paper.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;

@ConfigMapping(prefix = "papers")
public interface PapersConfig {

  /** Whose calendar says which day is today. */
  ZoneId timeZone();
}
