package com.volan.garage.bm.expense.entity;

import java.time.YearMonth;

/**
 * What all expenses of one kind and one month cost together, and their smallest and largest
 * kilometres.
 *
 * @param lowestKm null when none of them says its kilometres, like highestKm
 */
public record ExpenseCostDO(
    ExpenseKind kind, YearMonth month, long totalCents, Integer lowestKm, Integer highestKm) {}
