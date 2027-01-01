package com.volan.garage.bm.car.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.make.boundary.MakeBF;
import com.volan.garage.bm.make.control.MakeAccessBA;
import com.volan.garage.bm.make.control.MakeLookupBA;
import com.volan.garage.bm.make.entity.ChoiceDO;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.ModelDO;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** An empty place in a table is a field that is left out. */
class CarMakeBATest {

  private static final MakeAccessBA TWO_MAKES =
      new MakeAccessBA(null) {
        @Override
        public List<MakeDO> findMakes() {
          return List.of(
              new MakeDO("volkswagen", "Volkswagen", List.of("VW", "Фолксваген")),
              new MakeDO("skoda", "Škoda", List.of()));
        }

        @Override
        public Map<String, List<ModelDO>> findModels(final Collection<String> makeKeys) {
          return makeKeys.contains("volkswagen")
              ? Map.of("volkswagen", List.of(new ModelDO("golf", "Golf", List.of("Голф"))))
              : Map.of();
        }
      };

  private final CarMakeBA rule = new CarMakeBA(new MakeBF(TWO_MAKES, new MakeLookupBA(TWO_MAKES)));

  @ParameterizedTest
  @CsvSource({
    ", , , , , , ,",
    "volkswagen, , , , volkswagen, Volkswagen, ,",
    "volkswagen, Skoda, golf, Octavia, volkswagen, Volkswagen, golf, Golf",
    ", vw, , ГОЛФ, volkswagen, Volkswagen, golf, Golf",
    ", vw, golf, , volkswagen, Volkswagen, golf, Golf",
    "volkswagen, , , golf, volkswagen, Volkswagen, golf, Golf",
    ", skoda, , , skoda, Škoda, ,"
  })
  void whatIsInTheListsIsSavedWithKeysAndNames(
      final String askedMakeKey,
      final String askedMake,
      final String askedModelKey,
      final String askedModel,
      final String makeKey,
      final String make,
      final String modelKey,
      final String model) {
    final var asked = car(askedMakeKey, askedMake, askedModelKey, askedModel);

    assertThat(rule.accepted(asked, null)).isEqualTo(car(makeKey, make, modelKey, model));
  }

  @ParameterizedTest
  @CsvSource({
    "opel, , , , MAKE_NOT_IN_LIST",
    "opel, vw, , , MAKE_NOT_IN_LIST",
    ", Opel, , , MAKE_NOT_IN_LIST",
    ", Opel, , Golf, MAKE_NOT_IN_LIST",
    ", -, , , MAKE_NOT_IN_LIST",
    "volkswagen, , polo, , MODEL_NOT_OF_MAKE",
    "volkswagen, , polo, Golf, MODEL_NOT_OF_MAKE",
    "volkswagen, , , Polo, MODEL_NOT_OF_MAKE",
    "skoda, , golf, , MODEL_NOT_OF_MAKE",
    ", , golf, , MODEL_NOT_OF_MAKE",
    ", , , Golf, MODEL_NOT_OF_MAKE"
  })
  void whatIsNotInTheListsIsRefused(
      final String makeKey,
      final String make,
      final String modelKey,
      final String model,
      final String code) {
    isRefused(car(makeKey, make, modelKey, model), null, code);
  }

  @ParameterizedTest
  @CsvSource({
    // the old car, what is sent
    "Opell, , Opell,",
    "Opell, Korsa, Opell, Korsa",
    "Opell, Korsa, Opell,",
    "vw, Gollf, Volkswagen, Gollf",
    ", Gollf, , Gollf"
  })
  void anOldTextMayBeRepeated(
      final String oldMake, final String oldModel, final String make, final String model) {
    final CarDetailsDO now = asShown(oldMake, oldModel);

    final ChoiceDO accepted = rule.accepted(car(null, make, null, model), now).choice();

    assertThat(accepted.make()).isEqualTo(make);
    assertThat(accepted.model()).isEqualTo(model);
    assertThat(accepted.makeKey()).isEqualTo(now.makeKey());
    assertThat(accepted.modelKey()).isNull();
  }

  @ParameterizedTest
  @CsvSource({
    "Opell, , opell, , MAKE_NOT_IN_LIST",
    "Opell, , Opelll, , MAKE_NOT_IN_LIST",
    "vw, , Opell, , MAKE_NOT_IN_LIST",
    ", , Opell, , MAKE_NOT_IN_LIST",
    "vw, Gollf, vw, gollf, MODEL_NOT_OF_MAKE",
    "vw, Gollf, skoda, Gollf, MODEL_NOT_OF_MAKE",
    "vw, Gollf, , Gollf, MODEL_NOT_OF_MAKE",
    "Opell, Korsa, vw, Korsa, MODEL_NOT_OF_MAKE",
    "vw, Golf, vw, Gollf, MODEL_NOT_OF_MAKE"
  })
  void anotherTextThanTheOldOneIsRefused(
      final String oldMake,
      final String oldModel,
      final String make,
      final String model,
      final String code) {
    isRefused(car(null, make, null, model), asShown(oldMake, oldModel), code);
  }

  /** A key is never an old text. */
  @Test
  void anOldTextSentAsAKeyIsRefused() {
    isRefused(car("Opell", null, null, null), asShown("Opell", null), "MAKE_NOT_IN_LIST");
    isRefused(car(null, "vw", "Gollf", null), asShown("vw", "Gollf"), "MODEL_NOT_OF_MAKE");
  }

  private void isRefused(final CarDetailsDO asked, final CarDetailsDO now, final String code) {
    final var refusal =
        catchThrowableOfType(BusinessException.class, () -> rule.accepted(asked, now));

    assertThat(refusal).isNotNull();
    assertThat(refusal.code()).hasToString(code);
  }

  /** As the owner of a car from before the lists sees it. */
  private static CarDetailsDO asShown(final String make, final String model) {
    final CarDetailsDO saved = car(null, make, null, model);
    return saved.with(new MakeLookupBA(TWO_MAKES).asListed(List.of(saved.choice())).getFirst());
  }

  private static CarDetailsDO car(
      final String makeKey, final String make, final String modelKey, final String model) {
    return new CarDetailsDO("Old van", null, makeKey, make, modelKey, model, null, null);
  }
}
