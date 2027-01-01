package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.boundary.FillBF;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.bm.fill.entity.FillRequestDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import com.volan.garage.generated.contract.garage.v1.FillsApi;
import com.volan.garage.generated.contract.garage.v1.model.Fill;
import com.volan.garage.generated.contract.garage.v1.model.FillDetails;
import com.volan.garage.generated.contract.garage.v1.model.FillPage;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/fills")
@RolesAllowed("member")
public class FillResource implements FillsApi {

  private final FillBF fills;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public FillResource(
      final FillBF fills, final JsonWebToken token, final HttpServerResponse response) {
    this.fills = fills;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public Fill addFill(final UUID carId, final String idempotencyKey, final FillDetails request) {
    final var added =
        fills.add(new FillRequestDO(carId, token.getSubject(), idempotencyKey, toDetails(request)));
    response.putHeader(
        HttpHeaders.LOCATION, CarResource.PATH + "/" + carId + "/fills/" + added.fill().id());
    return toContract(added);
  }

  @Override
  public FillPage listFills(final UUID carId, final String after, final Integer size) {
    final var page = fills.list(carId, token.getSubject(), FillPlaceDO.parse(after), size);
    final var next = page.nextAfter();
    return new FillPage()
        .fills(page.fills().stream().map(FillResource::toContract).toList())
        .nextAfter(next == null ? null : next.asText());
  }

  @Override
  public Fill changeFill(final UUID carId, final UUID fillId, final FillDetails request) {
    return toContract(fills.change(fillId, carId, token.getSubject(), toDetails(request)));
  }

  @Override
  public void deleteFill(final UUID carId, final UUID fillId) {
    fills.delete(fillId, carId, token.getSubject());
  }

  /** Also for the entries of an import. */
  static FillDetailsDO toDetails(final FillDetails request) {
    final var fuel = request.getFuel();
    return new FillDetailsDO(
        request.getFilledOn(),
        request.getOdometerKm(),
        fuel == null ? null : Fuel.valueOf(fuel.name()),
        request.getAmountMilli(),
        request.getTotalCents(),
        request.getFull(),
        Boolean.TRUE.equals(request.getMissedBefore()));
  }

  private static Fill toContract(final MeasuredFillDO measured) {
    final var details = measured.fill().details();
    return new Fill()
        .fillId(measured.fill().id())
        .filledOn(details.filledOn())
        .odometerKm(details.odometerKm())
        .fuel(
            com.volan.garage.generated.contract.garage.v1.model.Fuel.fromValue(
                details.fuel().name()))
        .amountMilli(details.amountMilli())
        .totalCents(details.totalCents())
        .full(details.full())
        .missedBefore(details.missedBefore())
        .consumptionPer100Km(measured.consumptionPer100Km());
  }
}
