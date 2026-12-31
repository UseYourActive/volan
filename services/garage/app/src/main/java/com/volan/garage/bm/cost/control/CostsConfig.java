package com.volan.garage.bm.cost.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;

@ConfigMapping(prefix = "costs")
public interface CostsConfig {

  /** Whose calendar says which day is today. */
  ZoneId timeZone();

  /** The longest time somebody can ask for. */
  int mostYears();
}
