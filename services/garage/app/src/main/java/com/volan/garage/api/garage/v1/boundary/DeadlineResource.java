package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.MissingPapersDO;
import com.volan.garage.generated.contract.garage.v1.DeadlinesApi;
import com.volan.garage.generated.contract.garage.v1.model.CarWithMissingPapers;
import com.volan.garage.generated.contract.garage.v1.model.Deadline;
import com.volan.garage.generated.contract.garage.v1.model.DeadlineReason;
import com.volan.garage.generated.contract.garage.v1.model.Deadlines;
import com.volan.garage.generated.contract.garage.v1.model.PaperKind;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/deadlines")
@RolesAllowed("member")
public class DeadlineResource implements DeadlinesApi {

  private final PaperBF papers;
  private final JsonWebToken token;

  public DeadlineResource(final PaperBF papers, final JsonWebToken token) {
    this.papers = papers;
    this.token = token;
  }

  @Override
  public Deadlines listDeadlines() {
    final var found = papers.deadlines(token.getSubject());
    return new Deadlines()
        .papers(found.papers().stream().map(DeadlineResource::toContract).toList())
        .cars(found.cars().stream().map(DeadlineResource::toContract).toList());
  }

  private static Deadline toContract(final DeadlineDO deadline) {
    return new Deadline()
        .carId(deadline.carId())
        .carName(deadline.carName())
        .paperId(deadline.paperId())
        .kind(toContract(deadline.kind()))
        .validUntil(deadline.place().validUntil())
        .dueOn(deadline.deadline().dueOn())
        .reason(DeadlineReason.fromValue(deadline.deadline().reason().name()))
        .daysLeft(deadline.daysLeft());
  }

  private static CarWithMissingPapers toContract(final MissingPapersDO car) {
    return new CarWithMissingPapers()
        .carId(car.carId())
        .name(car.carName())
        .missing(car.missing().stream().map(DeadlineResource::toContract).toList());
  }

  private static PaperKind toContract(final com.volan.garage.bm.paper.entity.PaperKind kind) {
    return PaperKind.fromValue(kind.name());
  }
}
