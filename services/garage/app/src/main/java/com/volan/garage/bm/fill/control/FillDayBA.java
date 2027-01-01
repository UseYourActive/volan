package com.volan.garage.bm.fill.control;

import com.volan.commons.error.InvalidFieldException;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Optional;

/** The days a fill can have. In UTC a fill right after midnight would be one of tomorrow. */
@ApplicationScoped
public class FillDayBA {

  /** As the contract names it. */
  static final String FIELD = "filledOn";

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  private final Clock clock;
  private final FillsConfig config;

  public FillDayBA(final Clock clock, final FillsConfig config) {
    this.clock = clock;
    this.config = config;
  }

  public void check(final LocalDate filledOn) {
    refusal(filledOn)
        .ifPresent(
            message -> {
              throw new InvalidFieldException(FIELD, message);
            });
  }

  /** What is allowed instead; empty for a day that a fill can have. */
  public Optional<String> refusal(final LocalDate filledOn) {
    final LocalDate today = LocalDate.ofInstant(clock.instant(), config.timeZone());
    if (filledOn.isAfter(today)) {
      return Optional.of("must not be in the future");
    }
    if (filledOn.isBefore(EARLIEST)) {
      return Optional.of("must not be before " + EARLIEST);
    }
    return Optional.empty();
  }
}
