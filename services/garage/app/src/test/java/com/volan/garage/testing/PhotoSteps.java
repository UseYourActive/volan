package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** What people do with the picture of their car, in their words. */
public final class PhotoSteps {

  /** 3 MB, the most a picture can have. */
  public static final int MOST_BYTES = 3_145_728;

  private PhotoSteps() {}

  public static String photoOf(final Object carId) {
    return CARS + "/" + carId + "/photo";
  }

  public static ValidatableResponse putPhoto(
      final RequestSpecification who, final Object carId, final byte[] file) {
    return who.contentType("image/png").body(file).put(photoOf(carId)).then();
  }

  public static ValidatableResponse openPhoto(final RequestSpecification who, final Object carId) {
    return who.get(photoOf(carId)).then();
  }

  public static ValidatableResponse deletePhoto(
      final RequestSpecification who, final Object carId) {
    return who.delete(photoOf(carId)).then();
  }
}
