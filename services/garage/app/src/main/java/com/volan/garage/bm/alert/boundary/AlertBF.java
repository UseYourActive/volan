package com.volan.garage.bm.alert.boundary;

import com.volan.garage.bm.alert.control.FirebaseSettingsBA;
import com.volan.garage.bm.alert.control.WakeChangesBA;
import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** The only door to alerts. */
@ApplicationScoped
public class AlertBF {

  private final FirebaseSettingsBA firebase;
  private final WakeChangesBA wakes;

  public AlertBF(final FirebaseSettingsBA firebase, final WakeChangesBA wakes) {
    this.firebase = firebase;
    this.wakes = wakes;
  }

  /** Empty when Google is not set up in this environment. */
  public Optional<FirebaseSettingsDO> firebaseSettings() {
    return firebase.settings();
  }

  /**
   * Notes in the transaction of the caller that the phones of this person are to look; they are
   * told after it. Without Google nothing is noted, because nobody would ever send it.
   */
  public void wakePhonesOf(final String ownerId) {
    if (firebase.settings().isPresent()) {
      wakes.noteFor(ownerId);
    }
  }
}
