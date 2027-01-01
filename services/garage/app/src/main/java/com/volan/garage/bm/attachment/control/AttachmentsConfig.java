package com.volan.garage.bm.attachment.control;

import io.smallrye.config.ConfigMapping;
import java.time.Duration;
import java.time.ZoneId;

@ConfigMapping(prefix = "attachments")
public interface AttachmentsConfig {

  /** Whose calendar says the day in the name of an attachment that came without one. */
  ZoneId timeZone();

  /** So many files are in the memory at the same time, on their way in or out. */
  int atOnce();

  /** So long a file waits for its turn. */
  Duration waitAtMost();
}
