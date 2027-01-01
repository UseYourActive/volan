package com.volan.garage.bm.alert.control;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.random.RandomGenerator;

/**
 * How long to wait after a failure: 1 minute, then twice as long each time, at most an hour. Up to
 * a fifth is added by chance, so that not all messages come back at the same moment.
 */
@ApplicationScoped
public class WakePauseBA {

  private static final Duration FIRST = Duration.ofMinutes(1);
  private static final Duration LONGEST = Duration.ofHours(1);
  private static final int DOUBLINGS_UNTIL_LONGEST = 6;
  private static final double MOST_BY_CHANCE = 0.2;

  private final RandomGenerator chance;

  @Inject
  public WakePauseBA() {
    this(new SecureRandom());
  }

  WakePauseBA(final RandomGenerator chance) {
    this.chance = chance;
  }

  /**
   * @param tries how often it failed, at least 1
   * @param atLeast what Google asked for
   */
  public Duration after(final int tries, final Duration atLeast) {
    final Duration doubled = FIRST.multipliedBy(1L << Math.min(tries - 1, DOUBLINGS_UNTIL_LONGEST));
    final Duration pause = doubled.compareTo(LONGEST) > 0 ? LONGEST : doubled;
    final Duration longer = pause.compareTo(atLeast) > 0 ? pause : atLeast;
    return longer.plusMillis((long) (longer.toMillis() * MOST_BY_CHANCE * chance.nextDouble()));
  }
}
