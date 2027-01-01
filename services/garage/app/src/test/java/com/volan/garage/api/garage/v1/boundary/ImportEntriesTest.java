package com.volan.garage.api.garage.v1.boundary;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.generated.contract.garage.v1.model.ImportFill;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ImportEntriesTest {

  private static final LocalDate DAY = LocalDate.of(2026, 5, 2);

  private static ImportFill good() {
    return new ImportFill()
        .filledOn(DAY)
        .odometerKm(10_000L)
        .fuel(com.volan.garage.generated.contract.garage.v1.model.Fuel.LPG)
        .amountMilli(30_000L)
        .totalCents(4_200L)
        .full(true);
  }

  private static FillEntryDO entry(final ImportFill fill) {
    try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
      return ImportEntries.toEntry(fill, factory.getValidator());
    }
  }

  private static ImportFill with(final String field, final Long value) {
    return switch (field) {
      case "odometerKm" -> good().odometerKm(value);
      case "amountMilli" -> good().amountMilli(value);
      case "totalCents" -> good().totalCents(value);
      default -> throw new IllegalArgumentException(field);
    };
  }

  @Test
  void aGoodEntryIsTakenWordForWord() {
    assertThat(entry(good()))
        .isEqualTo(
            FillEntryDO.of(new FillDetailsDO(DAY, 10_000, Fuel.LPG, 30_000, 4_200, true, false)));
    assertThat(entry(good().fuel(null).missedBefore(true)))
        .isEqualTo(FillEntryDO.of(new FillDetailsDO(DAY, 10_000, null, 30_000, 4_200, true, true)));
    assertThat(entry(good().equalNumber(2)).equalNumber()).isEqualTo(2);
  }

  @ParameterizedTest
  @CsvSource({
    "odometerKm, 0, 2000000",
    "amountMilli, 1, 1000000",
    "totalCents, 0, 10000000",
  })
  void aNumberHasTheLimitsOfASingleFill(final String field, final long least, final long most) {
    assertThat(entry(with(field, least)).invalidField()).isNull();
    assertThat(entry(with(field, most)).invalidField()).isNull();
    // The last two would look like good numbers when only their end was read
    for (final long wrong :
        new long[] {least - 1, most + 1, (1L << 32) + least, -(1L << 32) + most}) {
      assertThat(entry(with(field, wrong))).isEqualTo(FillEntryDO.invalid(field));
    }
    assertThat(entry(with(field, null))).isEqualTo(FillEntryDO.invalid(field));
  }

  @Test
  void whatEveryFillNeedsIsNamedWhenItIsMissing() {
    assertThat(entry(good().filledOn(null))).isEqualTo(FillEntryDO.invalid("filledOn"));
    assertThat(entry(good().full(null))).isEqualTo(FillEntryDO.invalid("full"));
  }

  @Test
  void ofSeveralWrongFieldsTheFirstByNameIsNamed() {
    assertThat(entry(new ImportFill())).isEqualTo(FillEntryDO.invalid("amountMilli"));
  }
}
