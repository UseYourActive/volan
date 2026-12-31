package com.volan.garage.bm.proposal.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.proposal.control.InspectionProposalBA;
import com.volan.garage.bm.proposal.control.InsuranceProposalBA;
import com.volan.garage.bm.proposal.control.ProposalChoicesBA;
import com.volan.garage.bm.proposal.control.TaxProposalBA;
import com.volan.garage.bm.proposal.control.VignetteProposalBA;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import com.volan.garage.bm.proposal.entity.ProposalRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;

/** What the rules in force say about a new paper. Nothing of it is stored. */
@ApplicationScoped
public class ProposalBF {

  private final CarBF cars;
  private final ProposalChoicesBA choices;
  private final InsuranceProposalBA insurances;
  private final InspectionProposalBA inspections;
  private final VignetteProposalBA vignettes;
  private final TaxProposalBA taxes;

  public ProposalBF(
      final CarBF cars,
      final ProposalChoicesBA choices,
      final InsuranceProposalBA insurances,
      final InspectionProposalBA inspections,
      final VignetteProposalBA vignettes,
      final TaxProposalBA taxes) {
    this.cars = cars;
    this.choices = choices;
    this.insurances = insurances;
    this.inspections = inspections;
    this.vignettes = vignettes;
    this.taxes = taxes;
  }

  public ProposalDO propose(
      final UUID carId, final String ownerId, final ProposalRequestDO request) {
    choices.check(request);
    final CarBE car = cars.get(carId, ownerId);
    return switch (request.kind()) {
      case INSURANCE -> insurances.propose(request.from(), request.partsOrOne());
      case INSPECTION ->
          inspections.propose(request.from(), request.result(), car.details().year());
      case VIGNETTE -> vignettes.propose(request.from(), request.sort(), request.startsAt());
      case TAX -> taxes.propose(request.from(), request.partsOrOne());
    };
  }
}
