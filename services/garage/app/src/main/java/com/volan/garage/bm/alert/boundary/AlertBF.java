package com.volan.garage.bm.alert.boundary;

import com.volan.garage.bm.alert.control.FirebaseSettingsBA;
import com.volan.garage.bm.alert.control.PhoneMessagesAccessBA;
import com.volan.garage.bm.alert.control.WakeChangesBA;
import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** The only door to alerts. */
@ApplicationScoped
public class AlertBF {

  private final FirebaseSettingsBA firebase;
  private final WakeChangesBA wakes;
  private final PhoneMessagesAccessBA choices;

  public AlertBF(
      final FirebaseSettingsBA firebase,
      final WakeChangesBA wakes,
      final PhoneMessagesAccessBA choices) {
    this.firebase = firebase;
    this.wakes = wakes;
    this.choices = choices;
  }

  /** Empty when Google is not set up in this environment. */
  public Optional<FirebaseSettingsDO> firebaseSettings() {
    return firebase.settings();
  }

  /**
   * Notes in the transaction of the caller that the phones of this person are to look; they are
   * told after it. Nothing is noted for whoever switched the messages off, and without Google
   * nothing at all, because nobody would ever send it.
   */
  public void wakePhonesOf(final String ownerId) {
    if (firebase.settings().isPresent()) {
      wakes.noteFor(ownerId);
    }
  }

  /** Whether the phones of this person are told about reminders; true for whoever never chose. */
  public boolean phoneMessagesWantedBy(final String personId) {
    return choices.wantedBy(personId);
  }

  /** Counts for all phones of the person. Switching off also drops what waits to be sent. */
  public void choosePhoneMessages(final String personId, final boolean wanted) {
    wakes.choose(personId, wanted);
  }
}
