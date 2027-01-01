package com.volan.garage.bm.reminder.control;

import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.reminder.entity.OpenReminderDO;
import com.volan.garage.bm.reminder.entity.ReminderBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Which reminders are still open. That is never stored: a reminder whose deadline is gone is not
 * open, so papers and cars need not know about reminders.
 */
@ApplicationScoped
public class OpenRemindersBA {

  private static final BinaryOperator<ReminderBE> LAST_STEP =
      BinaryOperator.minBy(Comparator.comparingInt(ReminderBE::step));

  private record Key(UUID paperId, PaperDeadlineDO deadline) {}

  /**
   * @param deadlines those of today
   * @param reminders all that were made for their papers, in any order
   * @return in the order of the deadlines, at most one for each
   */
  public List<OpenReminderDO> of(
      final List<DeadlineDO> deadlines, final List<ReminderBE> reminders) {
    // First the last one, then whether it was seen: otherwise an older one would come back.
    final Map<Key, ReminderBE> last =
        reminders.stream()
            .collect(
                Collectors.toMap(
                    made -> new Key(made.paperId(), made.deadline()),
                    Function.identity(),
                    LAST_STEP));
    return deadlines.stream()
        .flatMap(
            found ->
                Stream.ofNullable(last.get(new Key(found.paperId(), found.deadline())))
                    .filter(made -> made.seenAt() == null)
                    .map(made -> new OpenReminderDO(made.id(), found)))
        .toList();
  }
}
