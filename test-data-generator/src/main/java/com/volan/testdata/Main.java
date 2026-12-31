package com.volan.testdata;

import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * For everything that is not written in Java: one JSON object per line. {@code java -jar
 * test-data.jar cars 1000 --seed 7}
 */
public final class Main {

  private static final String USAGE =
      "Use: cars <count> [--members <count>] [--seed <number>] | orders <count> [--customers <count>] [--seed <number>] | customers <count> [--seed"
          + " <number>] | products";

  private Main() {}

  public static void main(final String[] args) {
    final PrintStream out = new PrintStream(System.out, false, StandardCharsets.UTF_8);
    try {
      write(List.of(args), out);
      out.flush();
    } catch (final IllegalArgumentException e) {
      System.err.println(e.getMessage() + "\n" + USAGE);
      System.exit(2);
    }
  }

  static void write(final List<String> args, final PrintStream out) {
    if (args.isEmpty()) {
      throw new IllegalArgumentException("Nothing was asked for");
    }
    final TestData data = TestData.of(option(args, "--seed", 1));
    final List<? extends Record> all =
        switch (args.getFirst()) {
          case "products" -> Product.ALL;
          case "customers" -> data.customers(count(args));
          case "cars" -> {
            final int count = count(args);
            yield data.cars(count, people(args, "--members", count));
          }
          case "orders" -> {
            final int count = count(args);
            yield data.orders(count, people(args, "--customers", count));
          }
          default -> throw new IllegalArgumentException("Not known: " + args.getFirst());
        };
    all.forEach(one -> out.print(Json.of(one) + "\n"));
  }

  /** Without an answer one for ten things, and never nobody. */
  private static int people(final List<String> args, final String name, final int things) {
    return Math.toIntExact(Math.max(1, option(args, name, things / 10)));
  }

  private static int count(final List<String> args) {
    if (args.size() < 2) {
      throw new IllegalArgumentException("How many?");
    }
    return Math.toIntExact(number(args.get(1)));
  }

  private static long option(final List<String> args, final String name, final long otherwise) {
    final int at = args.indexOf(name);
    if (at < 0) {
      return otherwise;
    }
    if (at + 1 == args.size()) {
      throw new IllegalArgumentException(name + " needs a number");
    }
    return number(args.get(at + 1));
  }

  private static long number(final String text) {
    if (!text.matches("\\d{1,9}")) {
      throw new IllegalArgumentException("Not a number: " + text);
    }
    return Long.parseLong(text);
  }
}
