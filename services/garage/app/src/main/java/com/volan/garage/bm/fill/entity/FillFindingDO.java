package com.volan.garage.bm.fill.entity;

/**
 * What is said about one entry of an import.
 *
 * @param refusal null when it is not refused
 * @param invalidField only with {@link EntryRefusal#INVALID_FIELD}
 * @param contradicts only with {@link EntryRefusal#ODOMETER_DOES_NOT_FIT}
 */
public record FillFindingDO(
    EntryState state, EntryRefusal refusal, String invalidField, FillReadingDO contradicts) {

  public static final FillFindingDO NEW = new FillFindingDO(EntryState.NEW, null, null, null);
  public static final FillFindingDO ALREADY_THERE =
      new FillFindingDO(EntryState.ALREADY_THERE, null, null, null);
  public static final FillFindingDO FUEL_MISSING =
      new FillFindingDO(EntryState.REFUSED, EntryRefusal.FUEL_MISSING, null, null);

  public static FillFindingDO invalid(final String field) {
    return new FillFindingDO(EntryState.REFUSED, EntryRefusal.INVALID_FIELD, field, null);
  }

  public static FillFindingDO contradicting(final FillReadingDO other) {
    return new FillFindingDO(EntryState.REFUSED, EntryRefusal.ODOMETER_DOES_NOT_FIT, null, other);
  }
}
