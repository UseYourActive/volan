package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.Make;
import com.volan.garage.generated.contract.garage.v1.model.MakeList;
import com.volan.garage.generated.contract.garage.v1.model.Model;
import com.volan.garage.generated.contract.garage.v1.model.ModelList;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.util.List;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class MakesContractTest {

  private static final String FOR_AN_HOUR = "private, max-age=3600";

  @Test
  void theMakesHaveEverythingTheContractPromises() {
    final MakeList all = kept(Makes.list("anna")).as(MakeList.class);

    assertThat(all.getMakes())
        .hasSizeBetween(80, 300)
        .contains(new Make().key("audi").name("Audi").searchNames(List.of("Ауди")));
  }

  @Test
  void theModelsOfAMakeHaveEverythingTheContractPromises() {
    final ModelList all = kept(Makes.models("anna", "audi")).as(ModelList.class);

    assertThat(all.getModels())
        .hasSizeBetween(1, 500)
        .contains(new Model().key("a3").name("A3").searchNames(List.of()));
  }

  @Test
  void everyRefusalHasTheSameForm() {
    for (final String path : List.of(Makes.PATH, Makes.modelsOf("audi"))) {
      assertProblem(Client.nobody().get(path), 401, "NOT_SIGNED_IN");
      assertProblem(Client.signedIn("anna", "customer").get(path), 403, "NOT_ALLOWED");
    }
    assertProblem(Makes.models("anna", "no-such-make"), 404, "MAKE_NOT_FOUND");
  }

  private static Response kept(final Response answer) {
    answer.then().statusCode(200).header("Cache-Control", FOR_AN_HOUR);
    return answer;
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
