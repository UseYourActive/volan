package com.volan.garage.bm.cost.control;

import com.volan.garage.bm.cost.entity.CostKind;
import com.volan.garage.bm.cost.entity.CostPartDO;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import com.volan.garage.bm.expense.boundary.ExpenseBF;
import com.volan.garage.bm.expense.entity.ExpenseCostDO;
import com.volan.garage.bm.fill.boundary.FillBF;
import com.volan.garage.bm.fill.entity.FillCostDO;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.PaperCostDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

/** Asks everybody who knows a price. Each of them checks who may read the car. */
@ApplicationScoped
public class CostPartsBA {

  private final PaperBF papers;
  private final FillBF fills;
  private final ExpenseBF expenses;

  public CostPartsBA(final PaperBF papers, final FillBF fills, final ExpenseBF expenses) {
    this.papers = papers;
    this.fills = fills;
    this.expenses = expenses;
  }

  public List<CostPartDO> find(final UUID carId, final String personId, final CostPeriodDO period) {
    final LocalDate from = period.from();
    final LocalDate to = period.to();
    return Stream.of(
            papers.costs(carId, personId, from, to).stream().map(CostPartsBA::ofPapers),
            fills.costs(carId, personId, from, to).stream().map(CostPartsBA::ofFills),
            expenses.costs(carId, personId, from, to).stream().map(CostPartsBA::ofExpenses))
        .flatMap(parts -> parts)
        .toList();
  }

  private static CostPartDO ofPapers(final PaperCostDO cost) {
    return new CostPartDO(
        CostKind.valueOf(cost.kind().name()),
        cost.month(),
        cost.totalCents(),
        cost.lowestKm(),
        cost.highestKm());
  }

  private static CostPartDO ofFills(final FillCostDO cost) {
    return new CostPartDO(
        CostKind.FUEL, cost.month(), cost.totalCents(), cost.lowestKm(), cost.highestKm());
  }

  private static CostPartDO ofExpenses(final ExpenseCostDO cost) {
    return new CostPartDO(
        CostKind.valueOf(cost.kind().name()),
        cost.month(),
        cost.totalCents(),
        cost.lowestKm(),
        cost.highestKm());
  }
}
