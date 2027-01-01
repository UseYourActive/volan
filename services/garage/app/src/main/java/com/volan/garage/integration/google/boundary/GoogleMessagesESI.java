package com.volan.garage.integration.google.boundary;

import com.volan.garage.integration.google.control.GoogleKeyBA;
import com.volan.garage.integration.google.control.GoogleMessagesClient;
import com.volan.garage.integration.google.entity.GoogleAnswerDO;
import com.volan.garage.integration.google.entity.GoogleKeyDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** The only door to the messages of Google. */
@ApplicationScoped
public class GoogleMessagesESI {

  private final GoogleKeyBA keys;
  private final GoogleMessagesClient client;

  public GoogleMessagesESI(final GoogleKeyBA keys, final GoogleMessagesClient client) {
    this.keys = keys;
    this.client = client;
  }

  /** The project for which the key is; empty when there is no key. */
  public Optional<String> projectOfTheKey() {
    return keys.key().map(GoogleKeyDO::projectId);
  }

  /**
   * Tells the phone at this address to look, and nothing else. It takes up to 10 seconds, so never
   * call it inside a transaction.
   */
  public GoogleAnswerDO sendLook(final String address) {
    return client.sendLook(
        keys.key().orElseThrow(() -> new IllegalStateException("There is no key of Google")),
        address);
  }
}
