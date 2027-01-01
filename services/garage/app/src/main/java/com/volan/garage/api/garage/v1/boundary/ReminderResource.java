package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.reminder.boundary.ReminderBF;
import com.volan.garage.bm.reminder.entity.OpenReminderDO;
import com.volan.garage.generated.contract.garage.v1.RemindersApi;
import com.volan.garage.generated.contract.garage.v1.model.DeadlineReason;
import com.volan.garage.generated.contract.garage.v1.model.PaperKind;
import com.volan.garage.generated.contract.garage.v1.model.Reminder;
import com.volan.garage.generated.contract.garage.v1.model.ReminderList;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/reminders")
@RolesAllowed("member")
public class ReminderResource implements RemindersApi {

  private final ReminderBF reminders;
  private final JsonWebToken token;

  public ReminderResource(final ReminderBF reminders, final JsonWebToken token) {
    this.reminders = reminders;
    this.token = token;
  }

  @Override
  public ReminderList listReminders() {
    return new ReminderList()
        .reminders(
            reminders.listOpen(token.getSubject()).stream()
                .map(ReminderResource::toContract)
                .toList());
  }

  @Override
  public void markReminderSeen(final UUID reminderId) {
    reminders.markSeen(reminderId, token.getSubject());
  }

  private static Reminder toContract(final OpenReminderDO open) {
    final DeadlineDO deadline = open.deadline();
    return new Reminder()
        .reminderId(open.reminderId())
        .carId(deadline.carId())
        .carName(deadline.carName())
        .paperId(deadline.paperId())
        .kind(PaperKind.fromValue(deadline.kind().name()))
        .validUntil(deadline.place().validUntil())
        .dueOn(deadline.deadline().dueOn())
        .reason(DeadlineReason.fromValue(deadline.deadline().reason().name()))
        .daysLeft(deadline.daysLeft());
  }
}
