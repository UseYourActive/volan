package com.volan.garage.test;

import static com.volan.garage.test.Cars.member;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;

import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarAccess;
import com.volan.garage.generated.contract.garage.v1.model.NewShare;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import com.volan.garage.generated.contract.garage.v1.model.Share;
import com.volan.garage.generated.contract.garage.v1.model.ShareRight;
import com.volan.garage.generated.contract.garage.v1.model.SharedCar;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class SharesContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final String ben = "ben-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aCarIsSharedTakenOverAndTheSharingEnded() {
    final UUID key = UUID.randomUUID();
    final Response answer =
        Shares.add(member(anna), car, key, Shares.details("Ben", ShareRight.ADD));
    final NewShare made = answer.then().statusCode(201).extract().as(NewShare.class);
    final Share waiting = made.getShare();
    answer.then().header("Location", endsWith(Shares.path(car, waiting.getShareId())));
    assertThat(made.getCode()).hasSize(43);
    assertThat(waiting.getCodeValidUntil()).isNotNull();
    assertThat(waiting.getSharedSince()).isNull();
    assertThat(Shares.of(anna, car)).containsExactly(waiting);

    final SharedCar taken =
        Shares.takeOver(member(ben), made.getCode())
            .then()
            .statusCode(201)
            .header("Location", endsWith(Shares.SHARED_CARS + "/" + car))
            .extract()
            .as(SharedCar.class);
    assertThat(taken.getCarId()).isEqualTo(car);

    final Share changed =
        Shares.change(
                member(anna), car, waiting.getShareId(), Shares.details("Benny", ShareRight.READ))
            .then()
            .statusCode(200)
            .extract()
            .as(Share.class);
    assertThat(changed.getName()).isEqualTo("Benny");
    assertThat(changed.getRight()).isEqualTo(ShareRight.READ);
    assertThat(changed.getCodeValidUntil()).isNull();
    assertThat(changed.getSharedSince()).isNotNull();
    assertThat(Shares.of(anna, car)).containsExactly(changed);

    Shares.end(member(anna), car, waiting.getShareId()).then().statusCode(204);
    Shares.end(member(anna), car, waiting.getShareId()).then().statusCode(204);
    assertThat(Shares.of(anna, car)).isEmpty();
    assertProblem(Shares.leave(member(ben), car), 404, "CAR_NOT_FOUND");
  }

  @Test
  void aSharedCarIsReadButNotChanged() {
    Shares.takeOver(member(ben), Shares.added(anna, car, "Ben").getCode()).then().statusCode(201);

    final Car shared =
        member(ben).get(Cars.CARS + "/" + car).then().statusCode(200).extract().as(Car.class);
    assertThat(shared.getCarId()).isEqualTo(car);
    assertThat(shared.getAccess()).isEqualTo(CarAccess.READ);
    for (final String part : List.of("/papers", "/fills", "/expenses", "/costs")) {
      member(ben).get(Cars.CARS + "/" + car + part).then().statusCode(200);
    }
    assertProblem(Cars.archive(ben, car), 403, "CAR_NOT_YOURS");

    Shares.leave(member(ben), car).then().statusCode(204);
    assertProblem(member(ben).get(Cars.CARS + "/" + car), 404, "CAR_NOT_FOUND");
  }

  @Test
  void whoeverHasACarLeavesItThemselves() {
    Shares.takeOver(member(ben), Shares.added(anna, car, "Ben").getCode()).then().statusCode(201);

    Shares.leave(member(ben), car).then().statusCode(204);

    assertThat(Shares.of(anna, car)).isEmpty();
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final var details = Shares.details("Ben", ShareRight.READ);
    final UUID key = UUID.randomUUID();
    final String code =
        Shares.add(member(anna), car, key, details)
            .then()
            .statusCode(201)
            .extract()
            .as(NewShare.class)
            .getCode();
    assertProblem(Shares.add(member(anna), car, key, details), 409, "IDEMPOTENCY_KEY_REUSED");
    assertProblem(Shares.takeOver(member(anna), code), 409, "CAR_IS_YOURS");
    Shares.takeOver(member(ben), code).then().statusCode(201);
    assertProblem(Shares.takeOver(member(ben), code), 404, "SHARE_CODE_NOT_FOUND");
    final String second = Shares.added(anna, car, "Ben").getCode();
    assertProblem(Shares.takeOver(member(ben), second), 409, "ALREADY_SHARED");
    assertProblem(
        Shares.change(member(anna), car, UUID.randomUUID(), details), 404, "SHARE_NOT_FOUND");
    assertProblem(member(ben).get(Shares.path(car)), 404, "CAR_NOT_FOUND");
    for (int i = 3; i <= 10; i++) {
      Shares.added(anna, car, "Person " + i);
    }
    assertProblem(
        Shares.add(member(anna), car, UUID.randomUUID(), details), 409, "TOO_MANY_SHARES");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(Shares.add(member(anna), car, UUID.randomUUID(), details), 409, "CAR_ARCHIVED");

    everyPathAnswers(Cars::nobody, 401, "NOT_SIGNED_IN");
    everyPathAnswers(() -> Client.signedIn(anna, "customer"), 403, "NOT_ALLOWED");
  }

  private void everyPathAnswers(
      final Supplier<RequestSpecification> who, final int status, final String code) {
    final var details = Shares.details("Ben", ShareRight.READ);
    final UUID nowhere = UUID.randomUUID();
    assertProblem(who.get().get(Shares.path(car)), status, code);
    assertProblem(Shares.add(who.get(), car, nowhere, details), status, code);
    assertProblem(Shares.change(who.get(), car, nowhere, details), status, code);
    assertProblem(Shares.end(who.get(), car, nowhere), status, code);
    assertProblem(Shares.takeOver(who.get(), "made-up-code"), status, code);
    assertProblem(Shares.leave(who.get(), car), status, code);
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
