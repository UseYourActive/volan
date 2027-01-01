package com.volan.garage.bm.reminder.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.OptionalInt;
import java.util.Random;
import java.util.stream.LongStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

class ReminderStepBATest {

  private record Given(List<Integer> days) implements RemindersConfig {}

  private static ReminderStepBA with(final Integer... days) {
    return new ReminderStepBA(new Given(List.of(days)));
  }

  @ParameterizedTest
  @CsvSource({"30,30", "29,30", "8,30", "7,7", "6,7", "5,7", "2,7", "1,1", "0,1", "-1,1", "-30,1"})
  void theSmallestStepThatIsNotSmallerThanTheDaysLeftCounts(final int daysLeft, final int step) {
    assertThat(with(30, 7, 1).stepFor(daysLeft)).hasValue(step);
  }

  @ParameterizedTest
  @ValueSource(ints = {Integer.MIN_VALUE, -31, 31, Integer.MAX_VALUE})
  void tooEarlyAndMoreThan30DaysAfterTheEndThereIsNone(final int daysLeft) {
    assertThat(with(30, 7, 1).stepFor(daysLeft)).isEmpty();
  }

  @Test
  void theOrderOfTheSettingDoesNotMatter() {
    final ReminderStepBA steps = with(1, 30, 7);

    assertThat(steps.stepFor(8)).hasValue(30);
    assertThat(steps.stepFor(0)).hasValue(1);
  }

  @Test
  void theSmallestAndTheLargestStepAreAccepted() {
    assertThat(with(365, 1).stepFor(365)).hasValue(365);
  }

  static Stream<List<Integer>> wrongSteps() {
    return Stream.of(List.of(), List.of(7, 7), List.of(7, 0), List.of(366, 7));
  }

  @ParameterizedTest
  @MethodSource("wrongSteps")
  void withStepsThatMakeNoSenseTheServiceDoesNotStart(final List<Integer> days) {
    assertThatThrownBy(() -> new ReminderStepBA(new Given(days)))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("reminders.days");
  }

  /** Each seed is one setting with one pattern of missed runs, so a red one can be repeated. */
  static LongStream seeds() {
    return LongStream.range(0, 1_000);
  }

  /** A run makes what it finds missing, as the unique key of the table lets it. */
  @ParameterizedTest
  @MethodSource("seeds")
  void whateverRunsAreMissedNoStepIsMadeTwiceAndARunBeforeTheEndMakesOne(final long seed) {
    final Random random = new Random(seed);
    final List<Integer> days = random.nextBoolean() ? List.of(30, 7, 1) : someSteps(random);
    final int largest = days.stream().mapToInt(Integer::intValue).max().orElseThrow();
    final ReminderStepBA steps = new ReminderStepBA(new Given(days));
    final int awake = random.nextInt(1, 101);

    final List<Integer> made = new ArrayList<>();
    boolean ranInTime = false;
    for (int daysLeft = largest + 5; daysLeft >= -35; daysLeft--) {
      if (random.nextInt(100) >= awake) {
        continue;
      }
      final OptionalInt step = steps.stepFor(daysLeft);
      // Several runs on one day
      for (int run = 0; run < 3; run++) {
        if (step.isPresent() && !made.contains(step.getAsInt())) {
          made.add(step.getAsInt());
        }
      }
      ranInTime |= daysLeft >= 0 && daysLeft <= largest;
      if (ranInTime) {
        assertThat(made).as("%d days before the end", daysLeft).isNotEmpty();
      }
    }

    // Each later one is nearer to the end, so none that was overtaken is made up
    for (int i = 1; i < made.size(); i++) {
      assertThat(made.get(i)).isLessThan(made.get(i - 1));
    }
    assertThat(days).containsAll(made);
  }

  private static List<Integer> someSteps(final Random random) {
    final HashSet<Integer> days = new HashSet<>();
    final int size = random.nextInt(1, 6);
    while (days.size() < size) {
      days.add(random.nextInt(1, 61));
    }
    return List.copyOf(days);
  }
}
