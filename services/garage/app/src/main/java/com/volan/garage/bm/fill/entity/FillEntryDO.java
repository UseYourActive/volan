package com.volan.garage.bm.fill.entity;

/**
 * One fill of an import, as it was sent.
 *
 * @param details null when a field breaks the limits of the contract
 * @param invalidField that field, as the contract names it, or null
 */
public record FillEntryDO(FillDetailsDO details, String invalidField) {

  public static FillEntryDO of(final FillDetailsDO details) {
    return new FillEntryDO(details, null);
  }

  public static FillEntryDO invalid(final String field) {
    return new FillEntryDO(null, field);
  }
}
