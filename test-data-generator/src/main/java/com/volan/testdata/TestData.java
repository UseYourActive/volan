package com.volan.testdata;

import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Data that looks like the real one. Everything follows from one number, the seed: the same seed
 * gives the same data on every computer, so a failed test can be repeated exactly.
 */
public final class TestData {

  /** Written down and never "now": then the data would not repeat. */
  private static final int LATEST_YEAR = 2026;

  /** The letters of Bulgarian plates: those that look the same in both alphabets. */
  private static final String PLATE_LETTERS = "ABCEHKMOPTXY";

  private static final String SEED_PROPERTY = "testdata.seed";

  private final long seed;
  private final Random random;

  private TestData(final long seed) {
    this.seed = seed;
    this.random = new Random(seed);
  }

  public static TestData of(final long seed) {
    return new TestData(seed);
  }

  /**
   * Other data in every run, which finds what nobody thought of. The seed is printed; {@code
   * -Dtestdata.seed=...} repeats that run.
   */
  public static TestData random() {
    final TestData data = of(Long.getLong(SEED_PROPERTY, System.nanoTime()));
    System.out.println("Test data: repeat it with -D" + SEED_PROPERTY + "=" + data.seed());
    return data;
  }

  public long seed() {
    return seed;
  }

  /** The number of one new member, as the sign-in would give it. */
  public String member() {
    return "member-" + HexFormat.of().toHexDigits(random.nextInt());
  }

  /** One car of one new member. */
  public NewCar car() {
    return car(member());
  }

  /** Four of five owners say everything about the car, the others only what they call it. */
  public NewCar car(final String owner) {
    final UUID key = new UUID(random.nextLong(), random.nextLong());
    final NewCar car = new NewCar(key, owner, oneOf(Names.CARS), null, null, null, null, null);
    return often() ? withDetails(car) : car;
  }

  /**
   * Many cars. One member in five has four of five cars, so somebody has a long list and somebody
   * has none.
   */
  public List<NewCar> cars(final int count, final int members) {
    final List<String> all = Stream.generate(this::member).limit(members).toList();
    final List<String> collectors = all.subList(0, Math.max(1, members / 5));
    return Stream.generate(() -> car(oneOf(often() ? collectors : all))).limit(count).toList();
  }

  /** Cars that every service must refuse, each with one single mistake. */
  public List<BrokenCar> brokenCars() {
    final NewCar good = withDetails(car());
    return List.of(
        new BrokenCar("no name", good.withName(null)),
        new BrokenCar("a name of spaces", good.withName("   ")),
        new BrokenCar("a name too long", good.withName("n".repeat(61))),
        new BrokenCar("a name in two lines", good.withName("Family\ncar")),
        new BrokenCar("a plate too long", good.withPlate(good.plate() + "12345")),
        new BrokenCar("a plate in two lines", good.withPlate("XX1234\nXX")),
        new BrokenCar("a make too long", good.withMake("m".repeat(41))),
        new BrokenCar("a make in two lines", good.withMake("To\nyota")),
        new BrokenCar("a model too long", good.withModel("m".repeat(41))),
        new BrokenCar("a model in two lines", good.withModel("Co\nrolla")),
        new BrokenCar("older than the first cars", good.withYear(1899)),
        new BrokenCar("from the far future", good.withYear(9999)),
        new BrokenCar("a fuel nobody knows", good.withFuel("WATER")));
  }

  private NewCar withDetails(final NewCar car) {
    final CarModel model = oneOf(CarModel.ALL);
    return car.withPlate(plate())
        .withMake(model.make())
        .withModel(model.model())
        .withYear(between(model.firstYear(), LATEST_YEAR))
        .withFuel(oneOf(model.fuels()));
  }

  /** The form of a real plate, but no region has the letters XX, so it belongs to nobody. */
  private String plate() {
    return String.format(Locale.ROOT, "XX%04d%c%c", between(0, 9999), plateLetter(), plateLetter());
  }

  private char plateLetter() {
    return PLATE_LETTERS.charAt(random.nextInt(PLATE_LETTERS.length()));
  }

  public <T> T oneOf(final List<T> values) {
    return values.get(random.nextInt(values.size()));
  }

  /** Both ends are possible. */
  public int between(final int smallest, final int largest) {
    return random.nextInt(smallest, largest + 1);
  }

  /** True in four of five cases. */
  public boolean often() {
    return random.nextInt(5) > 0;
  }
}
