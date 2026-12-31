package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.PaperRequestDO;
import com.volan.garage.generated.contract.garage.v1.PapersApi;
import com.volan.garage.generated.contract.garage.v1.model.Paper;
import com.volan.garage.generated.contract.garage.v1.model.PaperDetails;
import com.volan.garage.generated.contract.garage.v1.model.PaperPage;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.util.UUID;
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
  public void deletePaper(final UUID carId, final UUID paperId) {
    papers.delete(paperId, carId, token.getSubject());
  }

  private static PaperDetailsDO toDetails(final PaperDetails request) {
    return new PaperDetailsDO(
        PaperKind.valueOf(request.getKind().name()),
        request.getValidFrom(),
        request.getValidUntil(),
        request.getPriceCents(),
        request.getNote());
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
        .current(marked.current());
  }
}
