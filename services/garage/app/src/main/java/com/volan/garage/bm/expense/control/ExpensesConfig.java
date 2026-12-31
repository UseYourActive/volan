package com.volan.garage.bm.expense.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;

@ConfigMapping(prefix = "expenses")
public interface ExpensesConfig {

  /** Whose calendar says which day is today. */
  ZoneId timeZone();
}
