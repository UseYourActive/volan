package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarWithMissingPapers;
import com.volan.garage.generated.contract.garage.v1.model.Deadline;
import com.volan.garage.generated.contract.garage.v1.model.DeadlineReason;
import com.volan.garage.generated.contract.garage.v1.model.Deadlines;
import com.volan.garage.generated.contract.garage.v1.model.Paper;
import com.volan.garage.generated.contract.garage.v1.model.PaperDetails;
import com.volan.garage.generated.contract.garage.v1.model.PaperKind;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class DeadlinesContractTest {

  private static final LocalDate LONG_AGO = LocalDate.of(2020, 3, 31);

  private final String anna = "anna-" + UUID.randomUUID();

  @Test
  void theAnswerHasEverythingTheContractPromises() {
    final Car car = Cars.added(anna);
    final Paper paper =
        Papers.add(
                anna,
                car.getCarId(),
                UUID.randomUUID(),
                new PaperDetails()
                    .kind(PaperKind.INSURANCE)
                    .validFrom(LONG_AGO)
                    .validUntil(LONG_AGO))
            .then()
            .statusCode(201)
            .extract()
            .as(Paper.class);

    final Deadlines found = CarDeadlines.get(anna);

    assertThat(found.getPapers()).hasSize(1);
    final Integer daysLeft = found.getPapers().getFirst().getDaysLeft();
    // The clock of the running service is the real one
    assertThat(daysLeft).isNegative();
    assertThat(found)
        .isEqualTo(
            new Deadlines()
                .papers(
                    List.of(
                        new Deadline()
                            .carId(car.getCarId())
                            .carName(car.getName())
                            .paperId(paper.getPaperId())
                            .kind(PaperKind.INSURANCE)
                            .validUntil(LONG_AGO)
                            .dueOn(LONG_AGO)
                            .reason(DeadlineReason.END)
                            .daysLeft(daysLeft)))
                .cars(
                    List.of(
                        new CarWithMissingPapers()
                            .carId(car.getCarId())
                            .name(car.getName())
                            .missing(
                                List.of(
                                    PaperKind.INSPECTION, PaperKind.VIGNETTE, PaperKind.TAX)))));
  }

  @Test
  void withoutCarsTheListsAreEmpty() {
    assertThat(CarDeadlines.get(anna)).isEqualTo(new Deadlines().papers(List.of()).cars(List.of()));
  }

  @Test
  void everyRefusalHasTheSameForm() {
    assertProblem(Cars.nobody().get(CarDeadlines.PATH), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(CarDeadlines.PATH), 403, "NOT_ALLOWED");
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
