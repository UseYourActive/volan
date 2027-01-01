package com.volan.garage.bm.phone.control;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.phone.entity.PhoneBE;
import com.volan.garage.bm.phone.entity.PhoneErrorCode;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.util.UUID;
import org.jboss.logging.Logger;

/** Every change of a phone, each in one transaction. The address never gets into a log. */
@ApplicationScoped
@Transactional
public class PhoneChangesBA {

  static final int MOST_PHONES = 10;

  private static final Logger LOG = Logger.getLogger(PhoneChangesBA.class);

  private final PhoneAccessBA access;
  private final Clock clock;

  public PhoneChangesBA(final PhoneAccessBA access, final Clock clock) {
    this.access = access;
    this.clock = clock;
  }

  /** Again with the same address only says that the phone was seen. */
  public void register(final UUID phoneId, final String ownerId, final String address) {
    access.letOthersWait();
    if (access.belongsToAnother(phoneId, ownerId)) {
      throw notFound(phoneId);
    }
    final PhoneBE phone = new PhoneBE(phoneId, ownerId, address, clock.instant());
    final int moved = access.deleteOthersWithTheAddressOf(phone);
    access.save(phone);
    final int pushedOut = access.deleteLongestUnseenBeside(phone, MOST_PHONES);
    LOG.infof(
        "Phone %s was seen; forgotten: %d with its address, %d too many",
        phoneId, moved, pushedOut);
  }

  public void forget(final UUID phoneId, final String ownerId) {
    if (!access.delete(phoneId, ownerId)) {
      throw notFound(phoneId);
    }
    LOG.infof("Phone %s was forgotten", phoneId);
  }

  /** With a newer address it stays. */
  public void forgetUnreachable(final PhoneBE phone) {
    if (access.deleteWithAddress(phone)) {
      LOG.infof("Phone %s was forgotten: Google does not know its address", phone.id());
    }
  }

  /** The same for a phone of somebody else: that it exists is not said. */
  private static NotFoundException notFound(final UUID phoneId) {
    return new NotFoundException(PhoneErrorCode.PHONE_NOT_FOUND, "There is no phone " + phoneId);
  }
}
