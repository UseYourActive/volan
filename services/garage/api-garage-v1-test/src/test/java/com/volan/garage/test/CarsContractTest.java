package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.endsWith;

import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.sun.net.httpserver.HttpServer;
import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarDetails;
import com.volan.garage.generated.contract.garage.v1.model.CarPage;
import com.volan.garage.generated.contract.garage.v1.model.Fuel;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import com.volan.testdata.BrokenCar;
import com.volan.testdata.NewCar;
import com.volan.testdata.TestData;
import io.restassured.response.Response;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class CarsContractTest {

  private static final CarDetails VAN =
      new CarDetails()
          .name("Old van")
          .plate("TEST 002")
          .makeKey("toyota")
          .make("Toyota")
          .modelKey("corolla")
          .model("Corolla")
          .year(2015)
          .fuel(Fuel.DIESEL);

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();

  @Test
  void aCarHasEverythingTheContractPromises() {
    final Response answer = Cars.add(anna, UUID.randomUUID(), VAN);

    final Car car = answer.then().statusCode(201).extract().as(Car.class);
    answer.then().header("Location", endsWith(Cars.PATH + "/" + car.getCarId()));
    assertThat(car.getCarId()).isNotNull();
    assertThat(car.getCreatedAt()).isNotNull();
    assertThat(car.getArchivedAt()).isNull();
    assertThat(detailsOf(car)).isEqualTo(VAN);
    assertThat(Cars.get(anna, car.getCarId())).isEqualTo(car);
  }

  @Test
  void aCarIsAddedWithTheKeysOfTheListsAlone() {
    final CarDetails asked = new CarDetails().name("Old van").makeKey("audi").modelKey("a3");

    final Car car =
        Cars.add(anna, UUID.randomUUID(), asked).then().statusCode(201).extract().as(Car.class);

    assertThat(detailsOf(car))
        .isEqualTo(
            new CarDetails()
                .name("Old van")
                .makeKey("audi")
                .make("Audi")
                .modelKey("a3")
                .model("A3"));
  }

  @Test
  void whatIsNotInTheListsIsRefused() {
    final UUID car = Cars.added(anna).getCarId();
    final CarDetails noMake = new CarDetails().name("Old van").make("Toyotta");
    final CarDetails noModel = new CarDetails().name("Old van").makeKey("audi").modelKey("golf");

    assertProblem(Cars.add(anna, UUID.randomUUID(), noMake), 422, "MAKE_NOT_IN_LIST");
    assertProblem(Cars.change(anna, car, noMake), 422, "MAKE_NOT_IN_LIST");
    assertProblem(Cars.add(anna, UUID.randomUUID(), noModel), 422, "MODEL_NOT_OF_MAKE");
    assertProblem(Cars.change(anna, car, noModel), 422, "MODEL_NOT_OF_MAKE");
  }

  @Test
  void aListHasPages() {
    final Car first = Cars.added(anna);
    final Car second = Cars.added(anna);

    final CarPage page = page("?size=1");
    assertThat(page.getCars()).containsExactly(second);
    assertThat(page("?size=1&after=" + page.getNextAfter()))
        .satisfies(last -> assertThat(last.getCars()).containsExactly(first))
        .satisfies(last -> assertThat(last.getNextAfter()).isNull());
  }

  @Test
  void aChangedCarSaysWhatIsNew() {
    final Car before = Cars.added(anna);

    final Car changed =
        Cars.change(anna, before.getCarId(), VAN).then().statusCode(200).extract().as(Car.class);

    assertThat(detailsOf(changed)).isEqualTo(VAN);
    assertThat(changed.getCarId()).isEqualTo(before.getCarId());
    assertThat(changed.getCreatedAt()).isEqualTo(before.getCreatedAt());
    assertThat(Cars.get(anna, before.getCarId())).isEqualTo(changed);
  }

  @Test
  void anArchivedCarSaysSoUntilItIsBroughtBack() {
    final Car car = Cars.added(anna);

    final Car archived =
        Cars.archive(anna, car.getCarId()).then().statusCode(200).extract().as(Car.class);

    assertThat(archived.getArchivedAt()).isNotNull();
    assertThat(page("").getCars()).isEmpty();
    assertThat(page("?archived=true").getCars()).containsExactly(archived);

    Cars.restore(anna, car.getCarId()).then().statusCode(204);

    assertThat(page("").getCars()).containsExactly(car);
    assertThat(page("?archived=true").getCars()).isEmpty();
  }

  @Test
  void aSecondMemberGets404ForTheCarOfTheFirst() {
    final Car hers = Cars.added(anna);
    final UUID carId = hers.getCarId();

    assertProblem(Cars.open(boris, carId), 404, "CAR_NOT_FOUND");
    assertProblem(Cars.change(boris, carId, VAN), 404, "CAR_NOT_FOUND");
    assertProblem(Cars.archive(boris, carId), 404, "CAR_NOT_FOUND");
    assertProblem(Cars.restore(boris, carId), 404, "CAR_NOT_FOUND");

    assertThat(Cars.get(anna, carId)).isEqualTo(hers);
  }

  @Test
  void everyRefusalHasTheSameForm() {
    assertProblem(Cars.nobody().get(Cars.PATH), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(Cars.PATH), 403, "NOT_ALLOWED");
    assertProblem(Cars.open(anna, UUID.randomUUID()), 404, "CAR_NOT_FOUND");
    final UUID archived = Cars.added(anna).getCarId();
    Cars.archive(anna, archived).then().statusCode(200);
    assertProblem(Cars.change(anna, archived, VAN), 409, "CAR_ARCHIVED");
  }

  @Test
  void carsAsInRealLifeAreKeptAsTheirOwnerTypedThem() {
    for (final NewCar wanted : TestData.random().cars(20, 5)) {
      final Car car = Cars.add(anna, wanted).then().statusCode(201).extract().as(Car.class);

      assertThat(car.getMakeKey() == null).isEqualTo(wanted.make() == null);
      assertThat(car.getModelKey() == null).isEqualTo(wanted.model() == null);
      assertThat(detailsOf(car).makeKey(null).modelKey(null))
          .as("%s", wanted)
          .isEqualTo(
              new CarDetails()
                  .name(wanted.name())
                  .plate(wanted.plate())
                  .make(wanted.make())
                  .model(wanted.model())
                  .year(wanted.year())
                  .fuel(wanted.fuel() == null ? null : Fuel.fromValue(wanted.fuel())));
    }
  }

  @Test
  void everyMistakeIsRefusedAndNoneIsAFaultOfTheServer() {
    final TestData data = TestData.random();
    for (final BrokenCar broken : data.brokenCars()) {
      assertProblem(Cars.add(anna, broken.car()), 400, "INVALID_REQUEST");
    }
    // The same click with another name: a mistake of the client that must not be hidden
    final NewCar car = data.car();
    Cars.add(anna, car).then().statusCode(201);
    assertProblem(
        Cars.add(anna, car.withName("Another " + car.key())), 409, "IDEMPOTENCY_KEY_REUSED");
  }

  /** The other tests rely on it: they read every answer in this way. */
  @Test
  void anAnswerWithAFieldTheContractDoesNotKnowIsAnError() throws IOException {
    final String known =
        "\"carId\":\"%s\",\"name\":\"Old van\",\"createdAt\":\"2026-01-01T10:00:00Z\""
            .formatted(UUID.randomUUID());

    assertThat(readAsACar("{" + known + "}").getName()).isEqualTo("Old van");
    assertThatThrownBy(() -> readAsACar("{" + known + ",\"colour\":\"red\"}"))
        .hasRootCauseInstanceOf(UnrecognizedPropertyException.class)
        .hasMessageContaining("colour");
  }

  /** Something in the place of the service answers this text. */
  private static Car readAsACar(final String answer) throws IOException {
    final byte[] body = answer.getBytes(StandardCharsets.UTF_8);
    final HttpServer standIn =
        HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    standIn.createContext(
        "/",
        exchange -> {
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, body.length);
          exchange.getResponseBody().write(body);
          exchange.close();
        });
    standIn.start();
    try {
      return Cars.nobody()
          .baseUri("http://127.0.0.1:" + standIn.getAddress().getPort())
          .get(Cars.PATH)
          .as(Car.class);
    } finally {
      standIn.stop(0);
    }
  }

  private CarPage page(final String query) {
    return Cars.member(anna)
        .get(Cars.PATH + query)
        .then()
        .statusCode(200)
        .extract()
        .as(CarPage.class);
  }

  private static CarDetails detailsOf(final Car car) {
    return new CarDetails()
        .name(car.getName())
        .plate(car.getPlate())
        .makeKey(car.getMakeKey())
        .make(car.getMake())
        .modelKey(car.getModelKey())
        .model(car.getModel())
        .year(car.getYear())
        .fuel(car.getFuel());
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
    assertThat(problem.getRequestId()).isNotBlank();
  }
}
