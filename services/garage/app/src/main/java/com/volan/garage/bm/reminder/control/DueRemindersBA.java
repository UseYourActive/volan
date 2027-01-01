package com.volan.garage.bm.reminder.control;

import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.reminder.entity.DueReminderDO;
import com.volan.garage.bm.reminder.entity.ReminderBE;
import com.volan.garage.bm.reminder.entity.TimeOnDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Which deadlines need a reminder now, by the choice of their owners and what was made before. */
@ApplicationScoped
public class DueRemindersBA {

  private final ReminderStepBA steps;
  private final ReminderTimesBA times;
  private final ReminderAccessBA access;

  public DueRemindersBA(
      final ReminderStepBA steps, final ReminderTimesBA times, final ReminderAccessBA access) {
    this.steps = steps;
    this.times = times;
    this.access = access;
  }

  private record Key(UUID paperId, PaperDeadlineDO deadline) {}

  /**
   * It takes as many queries for many deadlines as for one.
   *
   * @param owners by the id of the car, for every car of the deadlines
   */
  public List<DueReminderDO> of(
      final Collection<DeadlineDO> deadlines, final Map<UUID, String> owners) {
    final Map<String, List<TimeOnDO>> on = times.onFor(Set.copyOf(owners.values()));
    // What needs none even if nothing was made before needs no further look
    final List<DeadlineDO> near =
        deadlines.stream()
            .filter(
                found -> stepFor(found, on.get(owners.get(found.carId())), List.of()).isPresent())
            .toList();
    final Map<Key, List<Integer>> made =
        access.findOf(near.stream().map(DeadlineDO::paperId).distinct().toList()).stream()
            .collect(
                Collectors.groupingBy(
                    reminder -> new Key(reminder.paperId(), reminder.deadline()),
                    Collectors.mapping(ReminderBE::step, Collectors.toList())));
    return near.stream()
        .flatMap(
            found ->
                stepFor(
                        found,
                        on.get(owners.get(found.carId())),
                        made.getOrDefault(new Key(found.paperId(), found.deadline()), List.of()))
                    .stream()
                    .mapToObj(step -> new DueReminderDO(found, step)))
        .toList();
  }

  private OptionalInt stepFor(
      final DeadlineDO found, final List<TimeOnDO> on, final List<Integer> made) {
    return steps.stepFor(found.deadline().dueOn(), found.daysLeft(), on, made);
  }
}
