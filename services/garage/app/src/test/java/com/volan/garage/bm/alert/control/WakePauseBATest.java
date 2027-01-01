package com.volan.garage.bm.alert.control;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.random.RandomGenerator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class WakePauseBATest {

  private record Chance(double value) implements RandomGenerator {
    @Override
    public long nextLong() {
      throw new UnsupportedOperationException();
    }

    @Override
    public double nextDouble() {
      return value;
    }
  }

  private static Duration after(final int tries, final double chance, final Duration atLeast) {
    return new WakePauseBA(new Chance(chance)).after(tries, atLeast);
  }

  @ParameterizedTest
  @CsvSource({"1,1", "2,2", "3,4", "4,8", "5,16", "6,32", "7,60", "8,60", "100,60"})
  void eachPauseIsTwiceTheOneBeforeUntilAnHour(final int tries, final int minutes) {
    assertThat(after(tries, 0, Duration.ZERO)).hasMinutes(minutes);
  }

  @Test
  void chanceAddsUpToAFifth() {
    assertThat(after(1, 0.5, Duration.ZERO)).hasSeconds(66);
  }

  @Test
  void googleMayAskForALongerPauseButNotForAShorterOne() {
    assertThat(after(1, 0, Duration.ofMinutes(10))).hasMinutes(10);
    assertThat(after(5, 0, Duration.ofMinutes(10))).hasMinutes(16);
  }
}
