package com.volan.garage.bm.attachment.control;

import java.time.Duration;
import java.time.ZoneId;

record TestConfig(int atOnce) implements AttachmentsConfig {

  @Override
  public ZoneId timeZone() {
    return ZoneId.of("Europe/Sofia");
  }

  @Override
  public Duration waitAtMost() {
    return Duration.ofMillis(50);
  }
}
