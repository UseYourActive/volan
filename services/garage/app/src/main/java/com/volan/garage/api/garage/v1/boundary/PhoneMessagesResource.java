package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.alert.boundary.AlertBF;
import com.volan.garage.generated.contract.garage.v1.PhoneMessagesApi;
import com.volan.garage.generated.contract.garage.v1.model.PhoneMessages;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/phone-messages")
@RolesAllowed("member")
public class PhoneMessagesResource implements PhoneMessagesApi {

  private final AlertBF alerts;
  private final JsonWebToken token;

  public PhoneMessagesResource(final AlertBF alerts, final JsonWebToken token) {
    this.alerts = alerts;
    this.token = token;
  }

  @Override
  public PhoneMessages getPhoneMessages() {
    return new PhoneMessages().wanted(alerts.phoneMessagesWantedBy(token.getSubject()));
  }

  @Override
  public PhoneMessages setPhoneMessages(final PhoneMessages request) {
    alerts.choosePhoneMessages(token.getSubject(), request.getWanted());
    return new PhoneMessages().wanted(request.getWanted());
  }
}
