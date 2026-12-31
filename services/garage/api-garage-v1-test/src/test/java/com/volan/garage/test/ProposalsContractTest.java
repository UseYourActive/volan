package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.InsurerList;
import com.volan.garage.generated.contract.garage.v1.model.PaperProposal;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class ProposalsContractTest {

  private static final String INSURANCE = "?kind=INSURANCE&from=2027-01-31&parts=2";

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aProposalHasWhatTheContractPromises() {
    final PaperProposal proposal =
        Proposals.ask(anna, car, INSURANCE)
            .then()
            .statusCode(200)
            .extract()
            .as(PaperProposal.class);

    assertThat(proposal)
        .isEqualTo(
            new PaperProposal()
                .validFrom(LocalDate.of(2027, 1, 31))
                .validUntil(LocalDate.of(2028, 1, 30))
                .payments(List.of(LocalDate.of(2027, 1, 31), LocalDate.of(2027, 7, 31))));
  }

  @Test
  void theInsurersAreAListOfNames() {
    final InsurerList all =
        Proposals.insurers(anna)
            .then()
            .statusCode(200)
            .header("Cache-Control", "private, max-age=3600")
            .extract()
            .as(InsurerList.class);

    assertThat(all.getInsurers()).hasSizeBetween(10, 100).contains("Армеец");
  }

  @Test
  void everyRefusalHasTheSameForm() {
    for (final String path : List.of(Proposals.path(car) + INSURANCE, Proposals.INSURERS)) {
      assertProblem(Client.nobody().get(path), 401, "NOT_SIGNED_IN");
      assertProblem(Client.signedIn(anna, "customer").get(path), 403, "NOT_ALLOWED");
    }
    assertProblem(Proposals.ask(boris, car, INSURANCE), 404, "CAR_NOT_FOUND");
    assertProblem(
        Proposals.ask(anna, car, "?kind=VIGNETTE&from=2027-01-31"), 400, "INVALID_REQUEST");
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
