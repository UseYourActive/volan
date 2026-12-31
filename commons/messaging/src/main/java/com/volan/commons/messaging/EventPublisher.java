package com.volan.commons.messaging;

import com.volan.commons.error.SystemUnavailableException;

/** Takes one event to where the other services hear it. */
public interface EventPublisher {

  /**
   * @throws SystemUnavailableException it is not known to have arrived, so it has to be repeated
   */
  void publish(EventEnvelope event);
}
