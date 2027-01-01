package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.NewShare;
import com.volan.garage.generated.contract.garage.v1.model.Share;
import com.volan.garage.generated.contract.garage.v1.model.ShareCode;
import com.volan.garage.generated.contract.garage.v1.model.ShareDetails;
import com.volan.garage.generated.contract.garage.v1.model.ShareList;
import com.volan.garage.generated.contract.garage.v1.model.ShareRight;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.UUID;

/** How members share a car, as a client of the running service does it. */
public final class Shares {

  public static final String SHARED_CARS = "/garage/v1/shared-cars";

  private Shares() {}

  public static ShareDetails details(final String name, final ShareRight right) {
    return new ShareDetails().name(name).right(right);
  }

  public static Response add(
      final RequestSpecification who,
      final UUID carId,
      final UUID key,
      final ShareDetails details) {
    return who.header("Idempotency-Key", key.toString()).body(details).post(path(carId));
  }

  /** A code with which somebody may only look. */
  public static NewShare added(final String owner, final UUID carId, final String name) {
    return add(Cars.member(owner), carId, UUID.randomUUID(), details(name, ShareRight.READ))
        .then()
        .statusCode(201)
        .extract()
        .as(NewShare.class);
  }

  public static List<Share> of(final String owner, final UUID carId) {
    return Cars.member(owner)
        .get(path(carId))
        .then()
        .statusCode(200)
        .extract()
        .as(ShareList.class)
        .getShares();
  }

  public static Response change(
      final RequestSpecification who,
      final UUID carId,
      final UUID shareId,
      final ShareDetails details) {
    return who.body(details).put(path(carId, shareId));
  }

  public static Response end(final RequestSpecification who, final UUID carId, final UUID shareId) {
    return who.delete(path(carId, shareId));
  }

  public static Response takeOver(final RequestSpecification who, final String code) {
    return who.body(new ShareCode().code(code)).post(SHARED_CARS);
  }

  public static Response leave(final RequestSpecification who, final UUID carId) {
    return who.delete(SHARED_CARS + "/" + carId);
  }

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/shares";
  }

  public static String path(final UUID carId, final UUID shareId) {
    return path(carId) + "/" + shareId;
  }
}
