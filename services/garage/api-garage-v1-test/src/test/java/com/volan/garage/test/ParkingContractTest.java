package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.Parking;
import com.volan.garage.generated.contract.garage.v1.model.ParkingCity;
import com.volan.garage.generated.contract.garage.v1.model.ParkingHours;
import com.volan.garage.generated.contract.garage.v1.model.ParkingZone;
import com.volan.garage.generated.contract.garage.v1.model.ParkingZoneKind;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import com.volan.garage.generated.contract.garage.v1.model.Weekday;
import io.restassured.response.Response;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class ParkingContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  /** Prices and days change with the cities, so only what stays is compared here. */
  @Test
  void parkingHasEverythingTheContractPromises() {
    final Parking parking =
        CarParking.ask(anna, car).then().statusCode(200).extract().as(Parking.class);

    assertThat(parking.getMessage()).isEqualTo("TEST001");
    assertThat(parking.getMessageMissing()).isNull();
    assertThat(parking.getCities()).extracting(ParkingCity::getKey).contains("sofia", "varna");
    final ParkingZone blue =
        parking.getCities().stream()
            .filter(city -> "sofia".equals(city.getKey()))
            .findFirst()
            .orElseThrow()
            .getZones()
            .getFirst();
    assertThat(blue.getKind()).isEqualTo(ParkingZoneKind.BLUE);
    assertThat(blue).hasNoNullFieldsOrProperties();
    assertThat(blue.getHours())
        .flatExtracting(ParkingHours::getDays)
        .containsAll(List.of(Weekday.MONDAY, Weekday.FRIDAY));
  }

  @Test
  void everyRefusalHasTheSameForm() {
    assertProblem(Cars.nobody().get(CarParking.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(CarParking.path(car)), 403, "NOT_ALLOWED");
    assertProblem(CarParking.ask(boris, car), 404, "CAR_NOT_FOUND");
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
    assertThat(problem.getStatus()).isEqualTo(status);
  }
}
