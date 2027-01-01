package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.generated.contract.garage.v1.model.FillDetails;
import com.volan.garage.generated.contract.garage.v1.model.ImportFill;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

/**
 * Entries of an import have no limits in the contract, so that a bad one does not refuse the whole
 * request. Here each one gets the limits that the contract gives a single fill.
 */
final class ImportEntries {

  private ImportEntries() {}

  static FillEntryDO toEntry(final ImportFill fill, final Validator validator) {
    final FillDetails details =
        new FillDetails()
            .filledOn(fill.getFilledOn())
            .odometerKm(narrowed(fill.getOdometerKm()))
            .fuel(fill.getFuel())
            .amountMilli(narrowed(fill.getAmountMilli()))
            .totalCents(narrowed(fill.getTotalCents()))
            .full(fill.getFull())
            .missedBefore(fill.getMissedBefore());
    return validator.validate(details).stream()
        .map(ImportEntries::field)
        // Always the same one when several are wrong
        .sorted()
        .findFirst()
        .map(FillEntryDO::invalid)
        .orElseGet(() -> FillEntryDO.of(FillResource.toDetails(details), fill.getEqualNumber()));
  }

  /** What is too large for the type is also far outside the limits, and stays so. */
  private static Integer narrowed(final Long number) {
    return number == null ? null : Math.clamp(number, Integer.MIN_VALUE, Integer.MAX_VALUE);
  }

  private static String field(final ConstraintViolation<FillDetails> violation) {
    return violation.getPropertyPath().toString();
  }
}
