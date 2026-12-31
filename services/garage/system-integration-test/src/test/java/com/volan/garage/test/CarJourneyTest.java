package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.CarDetails;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("system")
class CarJourneyTest {

  @Test
  void theOthersHearInOrderWhatHappensToACar() {
    // GIVEN
    final UUID carId = Cars.added("anna").getCarId();

    // WHEN
    Cars.change("anna", carId, new CarDetails().name("Old van")).then().statusCode(200);
    Cars.archive("anna", carId).then().statusCode(200);

    // THEN
    assertThat(Queues.waitForEvents(carId, 3))
        .containsExactly("CarAdded", "CarChanged", "CarArchived");
  }
}
