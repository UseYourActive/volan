package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.is;

import com.volan.garage.generated.contract.garage.v1.model.CarPhoto;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class CarPhotosContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aPictureComesBackWithoutHiddenDataAndGoes() {
    final byte[] secret = "Comment\0made-up secret".getBytes(StandardCharsets.US_ASCII);

    final UUID photo = stored(CarPhotos.pngWith("tEXt", secret));

    assertThat(Cars.get(anna, car).getPhotoId()).isEqualTo(photo);
    final Response opened = CarPhotos.open(anna, car);
    opened
        .then()
        .statusCode(200)
        .header("Content-Type", is("image/png"))
        .header("X-Content-Type-Options", is("nosniff"))
        .header("Cache-Control", is("private, no-store"));
    assertThat(opened.asByteArray()).isEqualTo(CarPhotos.png());
    assertThat(stored(CarPhotos.png())).isNotEqualTo(photo);

    CarPhotos.delete(anna, car).then().statusCode(204);
    CarPhotos.delete(anna, car).then().statusCode(204);
    assertThat(Cars.get(anna, car).getPhotoId()).isNull();
  }

  @Test
  void threeMegabytesArriveAndOneByteMoreIsRefused() {
    final byte[] most = CarPhotos.pngOf(CarPhotos.MOST_BYTES);

    stored(most);

    assertThat(CarPhotos.open(anna, car).asByteArray()).isEqualTo(most);
    assertProblem(
        CarPhotos.put(anna, car, CarPhotos.pngOf(CarPhotos.MOST_BYTES + 1)), 413, "TOO_LARGE");
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final byte[] html = "<html></html>".getBytes(StandardCharsets.US_ASCII);

    assertProblem(Cars.nobody().get(CarPhotos.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(CarPhotos.path(car)), 403, "NOT_ALLOWED");
    assertProblem(CarPhotos.open(anna, car), 404, "PHOTO_NOT_FOUND");
    assertProblem(CarPhotos.open(boris, car), 404, "CAR_NOT_FOUND");
    assertProblem(CarPhotos.put(boris, car, CarPhotos.png()), 404, "CAR_NOT_FOUND");
    assertProblem(CarPhotos.delete(boris, car), 404, "CAR_NOT_FOUND");
    assertProblem(CarPhotos.put(anna, car, html), 422, "FILE_KIND_NOT_ALLOWED");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(CarPhotos.put(anna, car, CarPhotos.png()), 409, "CAR_ARCHIVED");
    assertProblem(CarPhotos.delete(anna, car), 409, "CAR_ARCHIVED");
  }

  private UUID stored(final byte[] file) {
    return CarPhotos.put(anna, car, file)
        .then()
        .statusCode(200)
        .extract()
        .as(CarPhoto.class)
        .getPhotoId();
  }

  private static void assertProblem(final Response answer, final int status, final String code) {
    final Problem problem =
        answer
            .then()
            .statusCode(status)
            .contentType("application/problem+json")
            .extract()
            .as(Problem.class);
    assertThat(problem.getCode()).isEqualTo(code);
  }
}
