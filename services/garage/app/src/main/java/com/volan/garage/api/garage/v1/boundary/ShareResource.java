package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.share.boundary.ShareBF;
import com.volan.garage.bm.share.entity.ShareBE;
import com.volan.garage.bm.share.entity.ShareDetailsDO;
import com.volan.garage.bm.share.entity.ShareRequestDO;
import com.volan.garage.generated.contract.garage.v1.SharesApi;
import com.volan.garage.generated.contract.garage.v1.model.NewShare;
import com.volan.garage.generated.contract.garage.v1.model.Share;
import com.volan.garage.generated.contract.garage.v1.model.ShareCode;
import com.volan.garage.generated.contract.garage.v1.model.ShareDetails;
import com.volan.garage.generated.contract.garage.v1.model.ShareList;
import com.volan.garage.generated.contract.garage.v1.model.ShareRight;
import com.volan.garage.generated.contract.garage.v1.model.SharedCar;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.time.ZoneOffset;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("")
@RolesAllowed("member")
public class ShareResource implements SharesApi {

  private final ShareBF shares;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public ShareResource(
      final ShareBF shares, final JsonWebToken token, final HttpServerResponse response) {
    this.shares = shares;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public NewShare addShare(
      final UUID carId, final String idempotencyKey, final ShareDetails request) {
    final var made =
        shares.add(
            new ShareRequestDO(carId, token.getSubject(), idempotencyKey, toDetails(request)));
    response.putHeader(
        HttpHeaders.LOCATION, CarResource.PATH + "/" + carId + "/shares/" + made.share().id());
    return new NewShare().share(toContract(made.share())).code(made.code());
  }

  @Override
  public ShareList listShares(final UUID carId) {
    return new ShareList()
        .shares(
            shares.list(carId, token.getSubject()).stream()
                .map(ShareResource::toContract)
                .toList());
  }

  @Override
  public Share changeShare(final UUID carId, final UUID shareId, final ShareDetails request) {
    return toContract(shares.change(carId, token.getSubject(), shareId, toDetails(request)));
  }

  @Override
  public void endShare(final UUID carId, final UUID shareId) {
    shares.end(carId, token.getSubject(), shareId);
  }

  @Override
  @Status(201)
  public SharedCar takeOverCar(final ShareCode request) {
    final UUID carId = shares.takeOver(request.getCode(), token.getSubject());
    response.putHeader(HttpHeaders.LOCATION, "/garage/v1/shared-cars/" + carId);
    return new SharedCar().carId(carId);
  }

  @Override
  public void leaveCar(final UUID carId) {
    shares.leave(carId, token.getSubject());
  }

  private static ShareDetailsDO toDetails(final ShareDetails request) {
    return new ShareDetailsDO(
        request.getName(),
        com.volan.garage.bm.share.entity.ShareRight.valueOf(request.getRight().name()));
  }

  private static Share toContract(final ShareBE share) {
    final Share shown =
        new Share()
            .shareId(share.id())
            .name(share.details().name())
            .right(ShareRight.fromValue(share.details().right().name()));
    return share.isWaiting()
        ? shown.codeValidUntil(share.expiresAt().atOffset(ZoneOffset.UTC))
        : shown.sharedSince(share.takenAt().atOffset(ZoneOffset.UTC));
  }
}
