package com.volan.testdata;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HexFormat;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Data that looks like the real one. Everything follows from one number, the seed: the same seed
 * gives the same data on every computer, so a failed test can be repeated exactly.
 */
public final class TestData {

  /** All data lies in the 90 days before this moment, never "now": then it would not repeat. */
  public static final Instant END = Instant.parse("2026-06-30T00:00:00Z");

  private static final Duration SPAN = Duration.ofDays(90);
  private static final String SEED = "testdata.seed";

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
    final TestData data = of(Long.getLong(SEED, System.nanoTime()));
    System.out.println("Test data: repeat it with -D" + SEED + "=" + data.seed());
    return data;
  }

  public long seed() {
    return seed;
  }

  public Customer customer() {
    final String id = "customer-" + HexFormat.of().toHexDigits(random.nextInt());
    return new Customer(id, oneOf(Names.ALL), id + "@example.com");
  }

  public List<Customer> customers(final int count) {
    return Stream.generate(this::customer).limit(count).toList();
  }

  public Product product() {
    return oneOf(Product.ALL);
  }

  /** One order of one new customer. */
  public NewOrder order() {
    return order(customer());
  }

  public NewOrder order(final Customer customer) {
    final List<Product> chosen = new ArrayList<>(Product.ALL);
    Collections.shuffle(chosen, random);
    // Most people buy one or two things, once or twice; a few buy a lot
    final int lines = often() ? between(1, 2) : between(3, 6);
    final List<NewOrder.Item> items =
        chosen.stream()
            .limit(lines)
            .map(p -> new NewOrder.Item(p.sku(), often() ? between(1, 2) : between(3, 10)))
            .toList();
    return new NewOrder(new UUID(random.nextLong(), random.nextLong()), customer, moment(), items);
  }

  /**
   * Many orders, oldest first. As in real life one customer in five places four of five orders, so
   * somebody has a long list and somebody has none.
   */
  public List<NewOrder> orders(final int count, final int customers) {
    final List<Customer> all = customers(customers);
    final List<Customer> regulars = all.subList(0, Math.max(1, customers / 5));
    return Stream.generate(() -> order(oneOf(often() ? regulars : all)))
        .limit(count)
        .sorted((a, b) -> a.placedAt().compareTo(b.placedAt()))
        .toList();
  }

  /** Orders that every service must refuse, each with one single mistake. */
  public List<BrokenOrder> brokenOrders() {
    final NewOrder good = order();
    final String sku = product().sku();
    return List.of(
        new BrokenOrder("nothing in it", good.with(List.of())),
        new BrokenOrder("nothing of a product", good.with(new NewOrder.Item(sku, 0))),
        new BrokenOrder("less than nothing", good.with(new NewOrder.Item(sku, -1))),
        new BrokenOrder("more than the limit", good.with(new NewOrder.Item(sku, 100))),
        new BrokenOrder("no product", good.with(new NewOrder.Item("", 1))),
        new BrokenOrder(
            "a product in small letters", good.with(new NewOrder.Item(sku.toLowerCase(), 1))),
        new BrokenOrder("a database command", good.with(new NewOrder.Item("' OR 1=1 --", 1))),
        new BrokenOrder(
            "too many lines", good.with(Collections.nCopies(51, new NewOrder.Item(sku, 1)))));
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

  private Instant moment() {
    return END.minusSeconds(random.nextLong(1, SPAN.toSeconds()));
  }
}
