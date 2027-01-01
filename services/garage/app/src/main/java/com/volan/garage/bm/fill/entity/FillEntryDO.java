package com.volan.garage.bm.fill.entity;

/**
 * One fill of an import, as it was sent.
 *
 * @param details null when a field breaks the limits of the contract
 * @param invalidField that field, as the contract names it, or null
 * @param equalNumber which one it is of several equal entries, or null when nobody said it
 */
public record FillEntryDO(FillDetailsDO details, String invalidField, Integer equalNumber) {

  public static FillEntryDO of(final FillDetailsDO details) {
    return of(details, null);
  }

  public static FillEntryDO of(final FillDetailsDO details, final Integer equalNumber) {
    return new FillEntryDO(details, null, equalNumber);
  }

  public static FillEntryDO invalid(final String field) {
    return new FillEntryDO(null, field, null);
  }
}
