package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.phone.boundary.PhoneBF;
import com.volan.garage.generated.contract.garage.v1.PhonesApi;
import com.volan.garage.generated.contract.garage.v1.model.PhoneRegistration;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/phones/{phoneId}")
@RolesAllowed("member")
public class PhoneResource implements PhonesApi {

  private final PhoneBF phones;
  private final JsonWebToken token;

  public PhoneResource(final PhoneBF phones, final JsonWebToken token) {
    this.phones = phones;
    this.token = token;
  }

  @Override
  public void registerPhone(final UUID phoneId, final PhoneRegistration request) {
    phones.register(phoneId, token.getSubject(), request.getAddress());
  }

  @Override
  public void forgetPhone(final UUID phoneId) {
    phones.forget(phoneId, token.getSubject());
  }
}
