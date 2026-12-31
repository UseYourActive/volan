package com.volan.garage.bm.proposal.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;

@ConfigMapping(prefix = "proposals")
public interface ProposalsConfig {

  /** Whose calendar says whether the discount of the tax is over. */
  ZoneId timeZone();
}
