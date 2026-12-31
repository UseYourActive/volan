package com.volan.garage.bm.make.boundary;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.make.control.NameComparisonBA;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.ModelDO;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** The rules of the data, over every make and model that the scripts bring. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class MakeBFTest {

  private static final String KEY = "^[a-z0-9]+(-[a-z0-9]+)*$";
  private static final int LONGEST = 40;
  private static final Path FIRST_LIST =
      Path.of("../db-migration/common/V011.00__first_makes_and_models.sql");

  @Inject MakeBF makes;

  @Test
  void theMakesOfEuropeanRoadsAreThere() {
    assertThat(makes.list())
        .hasSizeBetween(80, 300)
        .extracting(MakeDO::name)
        .contains(
            "Audi",
            "BMW",
            "BYD",
            "Citroën",
            "Dacia",
            "Fiat",
            "Ford",
            "GAZ",
            "Great Wall",
            "Lada",
            "Mercedes-Benz",
            "Moskvich",
            "Opel",
            "Peugeot",
            "Renault",
            "Škoda",
            "Tesla",
            "Toyota",
            "Trabant",
            "Volkswagen",
            "Wartburg",
            "ZAZ");
  }

  @ParameterizedTest
  @CsvSource({
    "Audi, A3",
    "BMW, 3 Series",
    "Citroën, C3",
    "Dacia, Logan",
    "Dacia, Sandero",
    "Dacia, 1310",
    "Lada, Niva",
    "Lada, Samara",
    "Mercedes-Benz, C-Class",
    "Moskvich, 412",
    "Moskvich, 2141",
    "Opel, Astra",
    "Peugeot, 206",
    "Renault, Clio",
    "Škoda, Felicia",
    "Škoda, Octavia",
    "Tesla, Model 3",
    "Toyota, Corolla",
    "Trabant, 601",
    "Volkswagen, Golf",
    "Wartburg, 353"
  })
  void aModelIsFoundByMakeAndName(final String make, final String model) {
    assertThat(makes.listModels(named(make).key())).extracting(ModelDO::name).contains(model);
  }

  /** Two owners of the same car must not end up with two keys. */
  @ParameterizedTest
  @CsvSource({
    "Opel, Crossland, Crossland X",
    "Opel, Grandland, Grandland X",
    "Opel, Mokka, Mokka X",
    "Subaru, XV, Crosstrek",
    "Nissan, Navara, Frontier",
    "Mitsubishi, ASX, Outlander Sport",
    "Mitsubishi, Space Runner, RVR",
    "Mitsubishi, Space Wagon, Chariot",
    "Kia, Quoris, K9",
    "Kia, Optima, K5",
    "Renault, Symbol, Thalia",
    "Isuzu, Piazza, Impulse",
    "Suzuki, S-Cross, SX4 S-Cross",
    "Ford, C-Max, Focus C-Max",
    "Infiniti, QX70, FX",
    "Lada, 2107, Riva",
    "Toyota, Carina, Carina II",
    "Toyota, Carina, Carina E",
    "Volkswagen, Transporter, T1",
    "Volkswagen, Transporter, T2",
    "Volkswagen, Transporter, T3",
    "Rover, P6, 2000",
    "Rover, P6, 2200",
    "Rover, P6, 3500",
    "Rover, 100, Metro",
    "Nissan, 200SX, Silvia",
    "Ferrari, 365, Daytona",
    "TVR, M Series, 3000S",
    "Mercedes-Benz, MB 100, 100 D",
    "Audi, e-tron, Q8 e-tron",
    "DS, 4, N°4",
    "Suzuki, Vitara, Grand Vitara",
    "Toyota, Aygo, Aygo X",
    "Toyota, Verso, Corolla Verso",
    "Volkswagen, Beetle, New Beetle",
    "Citroën, C5, C5 X",
    "Dacia, Nova, SupeRNova",
    "Fiat, 500, 500 Topolino",
    "Honda, CR-X, CR-X del Sol",
    "Chery, Tiggo, Tiggo 3",
    "Great Wall, Hover, Hover H3",
    "Great Wall, Hover, Hover H5",
    "Great Wall, Steed, Steed 5",
    "Alfa Romeo, GTV, Alfetta GTV",
    "Fiat, 127, 127 Panorama",
    "ARO, 24, 240",
    "ARO, 24, 244",
    "UAZ, 452, 3303",
    "UAZ, 452, 3741",
    "UAZ, 452, 3909",
    "UAZ, 452, 3962",
    "UAZ, 469, 3151",
    "UAZ, 469, 31512",
    "Maserati, Biturbo, 222",
    "Maserati, Biturbo, 228",
    "Maserati, Biturbo, 430",
    "Volvo, 260, 262C"
  })
  void anotherNameOfACarOrOfItsGenerationIsASearchName(
      final String make, final String model, final String otherName) {
    final List<ModelDO> models = makes.listModels(named(make).key());

    assertThat(models)
        .filteredOn(one -> one.name().equals(model))
        .singleElement()
        .satisfies(one -> assertThat(one.searchNames()).contains(otherName));
    assertThat(models).extracting(ModelDO::name).doesNotContain(otherName);
  }

  /** The car and its papers carry only one of these names, see the table of decision 0003. */
  @ParameterizedTest
  @CsvSource({
    "Volkswagen, Vento, Jetta",
    "Hyundai, Lantra, Elantra",
    "Rover, 200, 25",
    "Mercedes-Benz, M-Class, GLE-Class",
    "Chevrolet, Kalos, Aveo",
    "Citroën, GS, GSA",
    "Citroën, LN, LNA",
    "Jaguar, Mark 2, 240",
    "Jaguar, Mark 2, 340",
    "Jaguar, Mark X, 420G",
    "Daimler, 2.5 V8, V8-250",
    "LDV, 200, Pilot",
    "LDV, 400, Convoy",
    "Lincoln, Zephyr, MKZ",
    "Moskvich, 3, 3e",
    "Suzuki, SX4, S-Cross",
    "Hyundai, S-Coupé, Coupé",
    "Opel, Blitz, Bedford Blitz",
    "Great Wall, Hover, Hover H6",
    "Great Wall, Steed, Steed 6",
    "Ford, Tourneo, Tourneo Custom",
    "Lada, 110, 111",
    "Mercedes-Benz, S-Class, 560",
    "TVR, Tasmin, 350",
    "UAZ, 469, Hunter"
  })
  void aCarThatChangedWithItsNameIsAnEntryOfItsOwn(
      final String make, final String model, final String otherModel) {
    assertThat(makes.listModels(named(make).key()))
        .extracting(ModelDO::name)
        .contains(model, otherModel);
  }

  @Test
  void everyMakeHasModelsButNeverMoreThanTheContractSays() {
    assertThat(makes.list())
        .allSatisfy(
            make ->
                assertThat(makes.listModels(make.key())).as(make.name()).hasSizeBetween(1, 500));
  }

  @Test
  void noTwoMakesAndNoTwoModelsOfAMakeAreCalledTheSame() {
    final List<String> ofMakes = new ArrayList<>();
    for (final MakeDO make : makes.list()) {
      ofMakes.addAll(compared(make.name(), make.searchNames()));
      assertThat(makes.listModels(make.key()))
          .as(make.name())
          .flatExtracting(model -> compared(model.name(), model.searchNames()))
          .doesNotHaveDuplicates();
    }
    assertThat(ofMakes).doesNotHaveDuplicates();
  }

  @Test
  void everyKeyAndEveryNameHasItsForm() {
    for (final MakeDO make : makes.list()) {
      assertForm(make.key(), make.name(), make.searchNames());
      makes
          .listModels(make.key())
          .forEach(model -> assertForm(model.key(), model.name(), model.searchNames()));
    }
  }

  /** A later script cannot take a key away without this test. */
  @Test
  void everyKeyOfTheFirstListIsStillThere() throws IOException {
    final String script = Files.readString(FIRST_LIST);
    final var ofMakes = Pattern.compile("(?m)^\\('([a-z0-9-]+)', '[^']+', '\\{").matcher(script);
    final var ofModels =
        Pattern.compile("(?m)^\\('([a-z0-9-]+)', '([a-z0-9-]+)', '[^']+', '\\{").matcher(script);
    final var makesThen = ofMakes.results().map(found -> found.group(1)).toList();
    final var modelsThen =
        ofModels.results().map(found -> found.group(1) + "/" + found.group(2)).toList();

    final var makesNow = makes.list().stream().map(MakeDO::key).toList();
    final var modelsNow =
        makesNow.stream()
            .flatMap(make -> makes.listModels(make).stream().map(m -> make + "/" + m.key()))
            .toList();

    assertThat(makesThen).hasSize(178);
    assertThat(modelsThen).hasSize(2801);
    assertThat(makesNow).containsAll(makesThen);
    assertThat(modelsNow).containsAll(modelsThen);
  }

  @Test
  void peopleFindAMakeByItsBulgarianNameAndItsShortForm() {
    assertThat(named("Audi").searchNames()).contains("Ауди");
    assertThat(named("Volkswagen").searchNames()).contains("Фолксваген", "VW");
    assertThat(named("BMW").searchNames()).contains("БМВ");
    assertThat(named("Moskvich").searchNames()).contains("Москвич");
  }

  @Test
  void theListsAreSortedByNameAndMarksDoNotMoveAName() {
    final var names = makes.list().stream().map(MakeDO::name).toList();

    assertThat(names).isSortedAccordingTo((a, b) -> order(a).compareTo(order(b)));
    assertThat(names).containsSubsequence("SEAT", "Škoda", "Subaru", "Toyota");
    assertThat(makes.listModels("audi"))
        .extracting(ModelDO::name)
        .containsSubsequence("A3", "A4", "Q7", "TT");
  }

  private MakeDO named(final String name) {
    return makes.list().stream().filter(m -> m.name().equals(name)).findFirst().orElseThrow();
  }

  private static String order(final String name) {
    return NameComparisonBA.comparable(name);
  }

  private static List<String> compared(final String name, final List<String> searchNames) {
    return Stream.concat(Stream.of(name), searchNames.stream())
        .map(NameComparisonBA::comparable)
        .toList();
  }

  private static void assertForm(
      final String key, final String name, final List<String> searchNames) {
    assertThat(key).matches(KEY).hasSizeLessThanOrEqualTo(LONGEST);
    assertThat(Stream.concat(Stream.of(name), searchNames.stream()))
        .allSatisfy(
            one ->
                assertThat(one)
                    .isNotBlank()
                    .isEqualTo(one.strip())
                    .hasSizeLessThanOrEqualTo(LONGEST)
                    .doesNotContainIgnoringCase("Serisi"));
  }
}
