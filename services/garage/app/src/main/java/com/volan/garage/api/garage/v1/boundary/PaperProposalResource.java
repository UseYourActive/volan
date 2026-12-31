package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.boundary.ProposalBF;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import com.volan.garage.bm.proposal.entity.ProposalRequestDO;
import com.volan.garage.generated.contract.garage.v1.PaperProposalsApi;
import com.volan.garage.generated.contract.garage.v1.model.PaperProposal;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.time.LocalTime;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/paper-proposal")
@RolesAllowed("member")
public class PaperProposalResource implements PaperProposalsApi {

  private final ProposalBF proposals;
  private final JsonWebToken token;

  public PaperProposalResource(final ProposalBF proposals, final JsonWebToken token) {
    this.proposals = proposals;
    this.token = token;
  }

  @Override
  public PaperProposal proposePaper(
      final UUID carId,
      final String kind,
      final String from,
      final String sort,
      final String startsAt,
      final String result,
      final Integer parts) {
    final var request =
        new ProposalRequestDO(
            QueryValues.toChoice("kind", kind, PaperKind.class),
            QueryValues.toDay("from", from),
            QueryValues.toChoice("sort", sort, VignetteSort.class),
            startsAt == null ? null : LocalTime.parse(startsAt),
            QueryValues.toChoice("result", result, InspectionResult.class),
            parts);
    return toContract(proposals.propose(carId, token.getSubject(), request));
  }

  private static PaperProposal toContract(final ProposalDO proposal) {
    return new PaperProposal()
        .validFrom(proposal.period().from())
        .validUntil(proposal.period().until())
        .priceCents(proposal.priceCents())
        // Absent and not empty for a kind without parts, as the contract says
        .payments(proposal.payments().isEmpty() ? null : proposal.payments())
        .discountUntil(proposal.discountUntil())
        .discountPercent(proposal.discountPercent());
  }
}
