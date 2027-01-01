package com.volan.garage.bm.reminder.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.garage.bm.reminder.entity.TimeOnDO;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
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

  private static final LocalDate END = LocalDate.of(2027, 3, 31);

  private record Given(List<Integer> days) implements RemindersConfig {
    @Override
    public ZoneId timeZone() {
      return ZoneId.of("Europe/Sofia");
    }
  }

  private static ReminderStepBA with(final Integer... days) {
    return new ReminderStepBA(new Given(List.of(days)));
  }

  private static final ReminderStepBA STEPS = with(30, 14, 7, 1);

  private static TimeOnDO ever(final int days) {
    return new TimeOnDO(days, null);
  }

  private static TimeOnDO since(final int days, final int daysLeft) {
    return new TimeOnDO(days, END.minusDays(daysLeft));
  }

  /** The step of a deadline without any reminder, when every time that is offered is on. */
  private static OptionalInt firstStep(final ReminderStepBA steps, final int daysLeft) {
    final List<TimeOnDO> on = steps.offered().stream().map(ReminderStepBATest::ever).toList();
    return steps.stepFor(END, daysLeft, on, List.of());
  }

  @ParameterizedTest
  @CsvSource({"30,30", "29,30", "15,30", "14,14", "13,14", "8,14", "7,7", "6,7", "5,7", "2,7", "1,1", "0,1", "-1,1", "-30,1"})
  void theSmallestStepThatIsNotSmallerThanTheDaysLeftCounts(final int daysLeft, final int step) {
    assertThat(firstStep(STEPS, daysLeft)).hasValue(step);
  }

  @ParameterizedTest
  @ValueSource(ints = {Integer.MIN_VALUE, -31, 31, Integer.MAX_VALUE})
  void tooEarlyAndMoreThan30DaysAfterTheEndThereIsNone(final int daysLeft) {
    assertThat(firstStep(STEPS, daysLeft)).isEmpty();
  }

  @Test
  void theOrderOfTheSettingDoesNotMatter() {
    final ReminderStepBA steps = with(1, 30, 14, 7);

    assertThat(steps.offered()).containsExactly(30, 14, 7, 1);
    assertThat(firstStep(steps, 15)).hasValue(30);
    assertThat(firstStep(steps, 8)).hasValue(14);
    assertThat(firstStep(steps, 0)).hasValue(1);
  }

  @Test
  void theSmallestAndTheLargestStepAreAccepted() {
    assertThat(firstStep(with(365, 1), 365)).hasValue(365);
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

  @Test
  void onlyATimeThatIsOnCounts() {
    assertThat(STEPS.stepFor(END, 6, List.of(ever(30), ever(1)), List.of())).hasValue(30);
    assertThat(STEPS.stepFor(END, 1, List.of(ever(30), ever(7)), List.of())).hasValue(7);
    assertThat(STEPS.stepFor(END, 1, List.of(), List.of())).isEmpty();
  }

  @Test
  void noTimeThatIsNotSmallerThanOneMadeBefore() {
    final List<TimeOnDO> withoutSeven = List.of(ever(30), ever(14), ever(1));

    assertThat(STEPS.stepFor(END, 6, withoutSeven, List.of(7))).isEmpty();
    assertThat(STEPS.stepFor(END, 6, withoutSeven, List.of(30, 7))).isEmpty();
    assertThat(STEPS.stepFor(END, 1, withoutSeven, List.of(30, 7))).hasValue(1);
  }

  @Test
  void aTimeSwitchedOnAfterItsDayCountsOnlyForADeadlineWithoutAnyReminder() {
    final List<TimeOnDO> late = List.of(ever(30), since(14, 13));

    assertThat(STEPS.stepFor(END, 11, late, List.of(30))).isEmpty();
    assertThat(STEPS.stepFor(END, 11, late, List.of())).hasValue(14);
    assertThat(STEPS.stepFor(END, 11, List.of(ever(30), since(14, 14)), List.of(30))).hasValue(14);
  }

  @Test
  void aTimeSwitchedOnTooLateDoesNotHideALargerOneThatWasSleptThrough() {
    assertThat(STEPS.stepFor(END, 5, List.of(ever(14), since(7, 6)), List.of(30))).hasValue(14);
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
    final List<Integer> days = random.nextBoolean() ? List.of(30, 14, 7, 1) : someSteps(random);
    final int largest = days.stream().mapToInt(Integer::intValue).max().orElseThrow();
    final ReminderStepBA steps = new ReminderStepBA(new Given(days));
    final int awake = random.nextInt(1, 101);

    final List<Integer> made = new ArrayList<>();
    boolean ranInTime = false;
    for (int daysLeft = largest + 5; daysLeft >= -35; daysLeft--) {
      if (random.nextInt(100) >= awake) {
        continue;
      }
      final List<TimeOnDO> on = days.stream().map(ReminderStepBATest::ever).toList();
      // Several runs on one day
      for (int run = 0; run < 3; run++) {
        steps.stepFor(END, daysLeft, on, made).ifPresent(made::add);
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

  /** Anybody can switch any time on and off on any day, between the runs of that day too. */
  @ParameterizedTest
  @MethodSource("seeds")
  void whateverIsSwitchedOnAndOffNoStepIsMadeTwiceOrLateAndNoneIsLargerThanOneBefore(
      final long seed) {
    final Random random = new Random(seed);
    final List<Integer> days = random.nextBoolean() ? List.of(30, 14, 7, 1) : someSteps(random);
    final ReminderStepBA steps = new ReminderStepBA(new Given(days));
    final int awake = random.nextInt(1, 101);
    final int restless = random.nextInt(1, 101);
    final Map<Integer, TimeOnDO> on = new HashMap<>();
    days.forEach(time -> on.put(time, ever(time)));

    final List<Integer> made = new ArrayList<>();
    for (int daysLeft = steps.offered().getFirst() + 5; daysLeft >= -35; daysLeft--) {
      for (int run = 0; run < 3; run++) {
        if (random.nextInt(100) < restless) {
          final int time = days.get(random.nextInt(days.size()));
          if (on.remove(time) == null) {
            on.put(time, since(time, daysLeft));
          }
        }
        if (random.nextInt(100) >= awake) {
          continue;
        }
        final OptionalInt step = steps.stepFor(END, daysLeft, on.values(), made);
        if (step.isPresent()) {
          assertThat(on).containsKey(step.getAsInt());
          assertThat(step.getAsInt()).isGreaterThanOrEqualTo(daysLeft);
          if (!made.isEmpty()) {
            assertThat(step.getAsInt()).isLessThan(made.getLast());
            final LocalDate since = on.get(step.getAsInt()).onSince();
            assertThat(since == null || !since.isAfter(END.minusDays(step.getAsInt()))).isTrue();
          }
          made.add(step.getAsInt());
        }
      }
    }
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
