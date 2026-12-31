package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.cost.boundary.CostBF;
import com.volan.garage.bm.cost.entity.CostOfKindDO;
import com.volan.garage.bm.cost.entity.CostOfMonthDO;
import com.volan.garage.bm.cost.entity.CostsDO;
import com.volan.garage.generated.contract.garage.v1.CostsApi;
import com.volan.garage.generated.contract.garage.v1.model.CostKind;
import com.volan.garage.generated.contract.garage.v1.model.CostOfKind;
import com.volan.garage.generated.contract.garage.v1.model.CostOfMonth;
import com.volan.garage.generated.contract.garage.v1.model.Costs;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/costs")
@RolesAllowed("member")
public class CostResource implements CostsApi {

  private final CostBF costs;
  private final JsonWebToken token;

  public CostResource(final CostBF costs, final JsonWebToken token) {
    this.costs = costs;
    this.token = token;
  }

  @Override
  public Costs getCosts(final UUID carId, final String from, final String to) {
    return toContract(costs.get(carId, token.getSubject(), toDay("from", from), toDay("to", to)));
  }

  /** The framework would answer 404 for a day that is none, such as February 30. */
  private static LocalDate toDay(final String field, final String text) {
    try {
      return text == null ? null : LocalDate.parse(text);
    } catch (final DateTimeException _) {
      throw new InvalidFieldException(field, "must be a day of the calendar");
    }
  }

  private static Costs toContract(final CostsDO found) {
    return new Costs()
        .from(found.period().from())
        .to(found.period().to())
        .totalCents(found.totalCents())
        .byKind(found.byKind().stream().map(CostResource::toContract).toList())
        .byMonth(found.byMonth().stream().map(CostResource::toContract).toList())
        .kilometres(found.kilometres())
        .centsPer100Km(found.centsPer100Km());
  }

  private static CostOfKind toContract(final CostOfKindDO cost) {
    return new CostOfKind()
        .kind(CostKind.fromValue(cost.kind().name()))
        .totalCents(cost.totalCents());
  }

  private static CostOfMonth toContract(final CostOfMonthDO cost) {
    return new CostOfMonth().month(cost.month().toString()).totalCents(cost.totalCents());
  }
}
