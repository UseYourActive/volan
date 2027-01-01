package com.volan.garage.bm.reminder.control;

import com.volan.garage.bm.reminder.entity.ReminderTimeBE;
import com.volan.garage.bm.reminder.entity.ReminderTimesDO;
import com.volan.garage.bm.reminder.entity.TimeOnDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Which times are on for a person: those they chose, or every time that is offered. */
@ApplicationScoped
public class ReminderTimesBA {

  private final ReminderTimesAccessBA access;
  private final ReminderStepBA steps;
  private final ZoneId zone;

  public ReminderTimesBA(
      final ReminderTimesAccessBA access,
      final ReminderStepBA steps,
      final RemindersConfig config) {
    this.access = access;
    this.steps = steps;
    this.zone = config.timeZone();
  }

  public ReminderTimesDO of(final String ownerId) {
    final Set<Integer> on =
        access.findChoices(List.of(ownerId)).getOrDefault(ownerId, ofWhoeverNeverChose()).stream()
            .map(ReminderTimeBE::days)
            .collect(Collectors.toSet());
    return withThoseOn(on);
  }

  /** A time that is stored but not offered any more is left out. */
  ReminderTimesDO withThoseOn(final Set<Integer> on) {
    return new ReminderTimesDO(
        steps.offered(), steps.offered().stream().filter(on::contains).toList());
  }

  List<ReminderTimeBE> ofWhoeverNeverChose() {
    final Map<Integer, Instant> added = access.findAdded();
    return steps.offered().stream().map(days -> new ReminderTimeBE(days, added.get(days))).toList();
  }

  /** For each of these people, also for those who never chose. */
  public Map<String, List<TimeOnDO>> onFor(final Collection<String> ownerIds) {
    final Map<String, List<ReminderTimeBE>> choices = access.findChoices(ownerIds);
    final List<ReminderTimeBE> others = ofWhoeverNeverChose();
    return ownerIds.stream()
        .distinct()
        .collect(
            Collectors.toMap(
                Function.identity(), ownerId -> offeredOf(choices.getOrDefault(ownerId, others))));
  }

  private List<TimeOnDO> offeredOf(final List<ReminderTimeBE> times) {
    return times.stream()
        .filter(time -> steps.offered().contains(time.days()))
        .map(time -> new TimeOnDO(time.days(), dayOf(time.onSince())))
        .toList();
  }

  private LocalDate dayOf(final Instant moment) {
    return moment == null ? null : LocalDate.ofInstant(moment, zone);
  }
}
