package com.volan.garage.bm.phone.boundary;

import com.volan.garage.bm.phone.control.PhoneChangesBA;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;

/** The only door to phones. */
@ApplicationScoped
public class PhoneBF {

  private final PhoneChangesBA changes;

  public PhoneBF(final PhoneChangesBA changes) {
    this.changes = changes;
  }

  public void register(final UUID phoneId, final String ownerId, final String address) {
    changes.register(phoneId, ownerId, address);
  }

  public void forget(final UUID phoneId, final String ownerId) {
    changes.forget(phoneId, ownerId);
  }
}
