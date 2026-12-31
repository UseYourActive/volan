package com.volan.garage.bm.alert.boundary;

import com.volan.garage.bm.alert.control.FirebaseSettingsBA;
import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Optional;

/** The only door to alerts. */
@ApplicationScoped
public class AlertBF {

  private final FirebaseSettingsBA firebase;

  public AlertBF(final FirebaseSettingsBA firebase) {
    this.firebase = firebase;
  }

  /** Empty when Google is not set up in this environment. */
  public Optional<FirebaseSettingsDO> firebaseSettings() {
    return firebase.settings();
  }
}
