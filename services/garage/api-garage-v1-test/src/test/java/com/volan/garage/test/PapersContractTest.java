package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;

import com.volan.garage.generated.contract.garage.v1.model.InspectionDetails;
import com.volan.garage.generated.contract.garage.v1.model.InspectionResult;
import com.volan.garage.generated.contract.garage.v1.model.InsuranceDetails;
import com.volan.garage.generated.contract.garage.v1.model.Paper;
import com.volan.garage.generated.contract.garage.v1.model.PaperDetails;
import com.volan.garage.generated.contract.garage.v1.model.PaperKind;
import com.volan.garage.generated.contract.garage.v1.model.PaperPage;
import com.volan.garage.generated.contract.garage.v1.model.Payment;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import com.volan.garage.generated.contract.garage.v1.model.TaxDetails;
import com.volan.garage.generated.contract.garage.v1.model.VignetteDetails;
import com.volan.garage.generated.contract.garage.v1.model.VignetteSort;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class PapersContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aPaperHasEverythingTheContractPromises() {
    final UUID key = UUID.randomUUID();
    final PaperDetails wanted = insuranceUntil(2027).priceCents(25_000).note("Paid in two parts");
    final Response answer = Papers.add(anna, car, key, wanted);

    final Paper paper = answer.then().statusCode(201).extract().as(Paper.class);
    answer.then().header("Location", endsWith(Papers.path(car) + "/" + paper.getPaperId()));
    assertThat(paper)
        .isEqualTo(
            new Paper()
                .paperId(paper.getPaperId())
                .kind(PaperKind.INSURANCE)
                .validFrom(LocalDate.of(2026, 4, 1))
                .validUntil(LocalDate.of(2027, 3, 31))
                .priceCents(25_000)
                .note("Paid in two parts")
                .current(true));
    assertThat(Papers.add(anna, car, key, wanted).as(Paper.class)).isEqualTo(paper);
    assertThat(Papers.page(anna, car, "").getPapers()).containsExactly(paper);
  }

  @Test
  void eachKindKeepsWhatOnlyItHas() {
    final InsuranceDetails insurance =
        new InsuranceDetails().insurer("Example Insurance").policyNumber("EXAMPLE-0001");
    final InspectionDetails inspection =
        new InspectionDetails()
            .result(InspectionResult.PASSED)
            .odometerKm(123_456)
            .station("Example Station");
    final VignetteDetails vignette = new VignetteDetails().sort(VignetteSort.DAY).startsAt("09:30");
    final TaxDetails tax = new TaxDetails().year(2026);

    final Paper insured = added(insuranceUntil(2030).insurance(insurance));
    final Paper inspected =
        added(insuranceUntil(2029).kind(PaperKind.INSPECTION).inspection(inspection));
    final Paper onTheRoad = added(insuranceUntil(2028).kind(PaperKind.VIGNETTE).vignette(vignette));
    final Paper taxed = added(insuranceUntil(2027).kind(PaperKind.TAX).tax(tax));

    assertThat(insured.getInsurance()).isEqualTo(insurance);
    assertThat(inspected.getInspection()).isEqualTo(inspection);
    assertThat(onTheRoad.getVignette()).isEqualTo(vignette);
    assertThat(taxed.getTax()).isEqualTo(tax);
    assertThat(Papers.page(anna, car, "").getPapers())
        .containsExactly(insured, inspected, onTheRoad, taxed);
  }

  @Test
  void aListHasPagesAndEachSaysTheSameAboutWhatIsCurrent() {
    added(insuranceUntil(2027));
    added(insuranceUntil(2029));
    added(insuranceUntil(2028));

    final PaperPage all = Papers.page(anna, car, "");
    assertThat(all.getPapers()).extracting(Paper::getCurrent).containsExactly(true, false, false);
    final PaperPage first = Papers.page(anna, car, "?size=1");
    final PaperPage second = Papers.page(anna, car, "?size=2&after=" + first.getNextAfter());
    assertThat(first.getPapers()).isEqualTo(all.getPapers().subList(0, 1));
    assertThat(second.getPapers()).isEqualTo(all.getPapers().subList(1, 3));
    assertThat(second.getNextAfter()).isNull();
  }

  @Test
  void aPaperIsChangedAndDeleted() {
    final UUID paper = added(insuranceUntil(2027)).getPaperId();

    final Paper changed =
        Papers.change(anna, car, paper, insuranceUntil(2028))
            .then()
            .statusCode(200)
            .extract()
            .as(Paper.class);
    assertThat(Papers.page(anna, car, "").getPapers()).containsExactly(changed);
    assertThat(changed.getValidUntil()).isEqualTo(LocalDate.of(2028, 3, 31));

    Papers.delete(anna, car, paper).then().statusCode(204);
    assertThat(Papers.page(anna, car, "").getPapers()).isEmpty();
  }

  @Test
  void aPartIsMarkedAsPaid() {
    final LocalDate first = LocalDate.of(2026, 4, 1);
    final LocalDate second = LocalDate.of(2026, 10, 1);
    final InsuranceDetails insurance =
        new InsuranceDetails()
            .payments(
                List.of(
                    new Payment().dueOn(first).paid(true),
                    new Payment().dueOn(second).paid(false)));
    final Paper paper = added(insuranceUntil(2027).insurance(insurance));
    assertThat(paper.getInsurance()).isEqualTo(insurance);

    final Paper marked =
        Papers.markPart(anna, car, paper.getPaperId(), second, true)
            .then()
            .statusCode(200)
            .extract()
            .as(Paper.class);

    assertThat(marked.getInsurance().getPayments()).extracting(Payment::getPaid).containsOnly(true);
    assertThat(Papers.page(anna, car, "").getPapers()).containsExactly(marked);
    assertProblem(
        Papers.markPart(anna, car, paper.getPaperId(), first.plusDays(1), true),
        404,
        "PAYMENT_NOT_FOUND");
    assertProblem(
        Papers.markPart(boris, car, paper.getPaperId(), second, false), 404, "CAR_NOT_FOUND");
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final PaperDetails wanted = insuranceUntil(2027);
    final UUID paper = added(wanted).getPaperId();

    assertProblem(Cars.nobody().get(Papers.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(Papers.path(car)), 403, "NOT_ALLOWED");
    assertProblem(Papers.list(boris, car, ""), 404, "CAR_NOT_FOUND");
    assertProblem(Papers.change(boris, car, paper, wanted), 404, "CAR_NOT_FOUND");
    assertProblem(Papers.delete(anna, car, UUID.randomUUID()), 404, "PAPER_NOT_FOUND");
    assertProblem(refused(insuranceUntil(2026)), 422, "PAPER_ENDS_BEFORE_IT_BEGINS");
    assertProblem(refused(insuranceUntil(2027).priceCents(-1)), 400, "INVALID_REQUEST");
    assertProblem(
        refused(
            insuranceUntil(2027)
                .insurance(
                    new InsuranceDetails()
                        .addPaymentsItem(
                            new Payment().dueOn(LocalDate.of(2027, 4, 1)).paid(false)))),
        422,
        "PAYMENT_OUTSIDE_THE_PAPER");
    assertProblem(
        refused(insuranceUntil(2027).tax(new TaxDetails().year(2026))), 400, "INVALID_REQUEST");
    assertProblem(
        refused(
            insuranceUntil(2027)
                .kind(PaperKind.INSPECTION)
                .inspection(new InspectionDetails().result(InspectionResult.FAILED))),
        422,
        "FAILED_INSPECTION_ENDS_THE_SAME_DAY");
    assertProblem(
        Papers.change(anna, car, paper, insuranceUntil(2027).kind(PaperKind.TAX)),
        422,
        "PAPER_KIND_IS_FIXED");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(refused(wanted), 409, "CAR_ARCHIVED");
  }

  private Response refused(final PaperDetails paper) {
    return Papers.add(anna, car, UUID.randomUUID(), paper);
  }

  private Paper added(final PaperDetails paper) {
    return Papers.add(anna, car, UUID.randomUUID(), paper)
        .then()
        .statusCode(201)
        .extract()
        .as(Paper.class);
  }

  private static PaperDetails insuranceUntil(final int year) {
    return new PaperDetails()
        .kind(PaperKind.INSURANCE)
        .validFrom(LocalDate.of(2026, 4, 1))
        .validUntil(LocalDate.of(year, 3, 31));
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
