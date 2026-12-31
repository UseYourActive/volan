package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.alert.boundary.AlertBF;
import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import com.volan.garage.generated.contract.garage.v1.AlertSettingsApi;
import com.volan.garage.generated.contract.garage.v1.model.AlertSettings;
import com.volan.garage.generated.contract.garage.v1.model.FirebaseSettings;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/alert-settings")
@RolesAllowed("member")
public class AlertSettingsResource implements AlertSettingsApi {

  private final AlertBF alerts;

  public AlertSettingsResource(final AlertBF alerts) {
    this.alerts = alerts;
  }

  @Override
  public AlertSettings getAlertSettings() {
    final var firebase = alerts.firebaseSettings();
    return new AlertSettings()
        .googleSetUp(firebase.isPresent())
        .firebase(firebase.map(AlertSettingsResource::toContract).orElse(null));
  }

  private static FirebaseSettings toContract(final FirebaseSettingsDO firebase) {
    return new FirebaseSettings()
        .projectId(firebase.projectId())
        .applicationId(firebase.applicationId())
        .apiKey(firebase.apiKey())
        .senderId(firebase.senderId());
  }
}
