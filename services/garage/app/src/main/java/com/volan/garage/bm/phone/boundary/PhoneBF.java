package com.volan.garage.bm.phone.boundary;

import com.volan.garage.bm.phone.control.PhoneAccessBA;
import com.volan.garage.bm.phone.control.PhoneChangesBA;
import com.volan.garage.bm.phone.entity.PhoneBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** The only door to phones. */
@ApplicationScoped
public class PhoneBF {

  private final PhoneChangesBA changes;
  private final PhoneAccessBA access;

  public PhoneBF(final PhoneChangesBA changes, final PhoneAccessBA access) {
    this.changes = changes;
    this.access = access;
  }

  public void register(final UUID phoneId, final String ownerId, final String address) {
    changes.register(phoneId, ownerId, address);
  }

  public void forget(final UUID phoneId, final String ownerId) {
    changes.forget(phoneId, ownerId);
  }

  public List<PhoneBE> listOf(final String ownerId) {
    return access.listOf(ownerId);
  }

  /** Empty when this person has no such phone. */
  public Optional<PhoneBE> find(final UUID phoneId, final String ownerId) {
    return access.find(phoneId, ownerId);
  }

  /** Nobody is reached at its address any more. With a newer address it stays. */
  public void forgetUnreachable(final PhoneBE phone) {
    changes.forgetUnreachable(phone);
  }
}
