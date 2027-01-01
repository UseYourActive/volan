package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.web.Status;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.InspectionDO;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.InsuranceDO;
import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.PaperRequestDO;
import com.volan.garage.bm.paper.entity.PaymentDO;
import com.volan.garage.bm.paper.entity.TaxDO;
import com.volan.garage.bm.paper.entity.VignetteDO;
import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.generated.contract.garage.v1.PapersApi;
import com.volan.garage.generated.contract.garage.v1.model.InspectionDetails;
import com.volan.garage.generated.contract.garage.v1.model.InsuranceDetails;
import com.volan.garage.generated.contract.garage.v1.model.Paper;
import com.volan.garage.generated.contract.garage.v1.model.PaperDetails;
import com.volan.garage.generated.contract.garage.v1.model.PaperPage;
import com.volan.garage.generated.contract.garage.v1.model.Payment;
import com.volan.garage.generated.contract.garage.v1.model.PaymentState;
import com.volan.garage.generated.contract.garage.v1.model.TaxDetails;
import com.volan.garage.generated.contract.garage.v1.model.VignetteDetails;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/papers")
@RolesAllowed("member")
public class PaperResource implements PapersApi {

  private final PaperBF papers;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public PaperResource(
      final PaperBF papers, final JsonWebToken token, final HttpServerResponse response) {
    this.papers = papers;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public Paper addPaper(final UUID carId, final String idempotencyKey, final PaperDetails request) {
    final var added =
        papers.add(
            new PaperRequestDO(carId, token.getSubject(), idempotencyKey, toDetails(request)));
    response.putHeader(
        HttpHeaders.LOCATION, CarResource.PATH + "/" + carId + "/papers/" + added.paper().id());
    return toContract(added);
  }

  @Override
  public PaperPage listPapers(final UUID carId, final String after, final Integer size) {
    final var page = papers.list(carId, token.getSubject(), PaperPlaceDO.parse(after), size);
    final var next = page.nextAfter();
    return new PaperPage()
        .papers(page.papers().stream().map(PaperResource::toContract).toList())
        .nextAfter(next == null ? null : next.asText());
  }

  @Override
  public Paper changePaper(final UUID carId, final UUID paperId, final PaperDetails request) {
    return toContract(papers.change(paperId, carId, token.getSubject(), toDetails(request)));
  }

  @Override
  public Paper changePayment(
      final UUID carId, final UUID paperId, final LocalDate dueOn, final PaymentState request) {
    return toContract(
        papers.changePayment(paperId, carId, token.getSubject(), dueOn, request.getPaid()));
  }

  @Override
  public void deletePaper(final UUID carId, final UUID paperId) {
    papers.delete(paperId, carId, token.getSubject());
  }

  private static PaperDetailsDO toDetails(final PaperDetails request) {
    return new PaperDetailsDO(
        PaperKind.valueOf(request.getKind().name()),
        request.getValidFrom(),
        request.getValidUntil(),
        request.getPriceCents(),
        request.getNote(),
        ifThere(
            request.getInsurance(),
            said ->
                new InsuranceDO(
                    said.getInsurer(), said.getPolicyNumber(), toPayments(said.getPayments()))),
        ifThere(
            request.getInspection(),
            said ->
                new InspectionDO(
                    InspectionResult.valueOf(said.getResult().name()),
                    said.getOdometerKm(),
                    said.getStation())),
        ifThere(
            request.getVignette(),
            said ->
                new VignetteDO(
                    VignetteSort.valueOf(said.getSort().name()),
                    ifThere(said.getStartsAt(), LocalTime::parse))),
        ifThere(
            request.getTax(), said -> new TaxDO(said.getYear(), toPayments(said.getPayments()))));
  }

  /**
   * The contract lets null in, for the list and in it, and for the list it means the same as none.
   */
  private static List<PaymentDO> toPayments(final List<Payment> said) {
    if (said == null) {
      return List.of();
    }
    if (said.contains(null)) {
      throw new InvalidFieldException("payments", "must not contain null");
    }
    return said.stream().map(part -> new PaymentDO(part.getDueOn(), part.getPaid())).toList();
  }

  private static <T, R> R ifThere(final T said, final Function<T, R> translate) {
    return said == null ? null : translate.apply(said);
  }

  private static Paper toContract(final MarkedPaperDO marked) {
    final var details = marked.paper().details();
    return new Paper()
        .paperId(marked.paper().id())
        .kind(
            com.volan.garage.generated.contract.garage.v1.model.PaperKind.fromValue(
                details.kind().name()))
        .validFrom(details.validFrom())
        .validUntil(details.validUntil())
        .priceCents(details.priceCents())
        .note(details.note())
        .insurance(ifThere(details.insurance(), PaperResource::toContract))
        .inspection(ifThere(details.inspection(), PaperResource::toContract))
        .vignette(ifThere(details.vignette(), PaperResource::toContract))
        .tax(ifThere(details.tax(), PaperResource::toContract))
        .current(marked.current());
  }

  private static InsuranceDetails toContract(final InsuranceDO insurance) {
    return new InsuranceDetails()
        .insurer(insurance.insurer())
        .policyNumber(insurance.policyNumber())
        .payments(toContract(insurance.payments()));
  }

  private static TaxDetails toContract(final TaxDO tax) {
    return new TaxDetails().year(tax.year()).payments(toContract(tax.payments()));
  }

  /** Null, which leaves it out, when there is none. */
  private static List<Payment> toContract(final List<PaymentDO> payments) {
    return payments.isEmpty()
        ? null
        : payments.stream()
            .map(part -> new Payment().dueOn(part.dueOn()).paid(part.paid()))
            .toList();
  }

  private static InspectionDetails toContract(final InspectionDO inspection) {
    return new InspectionDetails()
        .result(
            com.volan.garage.generated.contract.garage.v1.model.InspectionResult.fromValue(
                inspection.result().name()))
        .odometerKm(inspection.odometerKm())
        .station(inspection.station());
  }

  private static VignetteDetails toContract(final VignetteDO vignette) {
    return new VignetteDetails()
        .sort(
            com.volan.garage.generated.contract.garage.v1.model.VignetteSort.fromValue(
                vignette.sort().name()))
        // Always HH:mm, because the contract lets no seconds in
        .startsAt(ifThere(vignette.startsAt(), LocalTime::toString));
  }
}
