package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.reminder.boundary.ReminderBF;
import com.volan.garage.bm.reminder.entity.ReminderTimesDO;
import com.volan.garage.generated.contract.garage.v1.ReminderTimesApi;
import com.volan.garage.generated.contract.garage.v1.model.ReminderTimes;
import com.volan.garage.generated.contract.garage.v1.model.ReminderTimesChoice;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/reminder-times")
@RolesAllowed("member")
public class ReminderTimesResource implements ReminderTimesApi {

  private final ReminderBF reminders;
  private final JsonWebToken token;

  public ReminderTimesResource(final ReminderBF reminders, final JsonWebToken token) {
    this.reminders = reminders;
    this.token = token;
  }

  @Override
  public ReminderTimes getReminderTimes() {
    return toContract(reminders.timesOf(token.getSubject()));
  }

  @Override
  public ReminderTimes changeReminderTimes(final ReminderTimesChoice choice) {
    return toContract(reminders.replaceTimes(choice.getDaysBefore(), token.getSubject()));
  }

  private static ReminderTimes toContract(final ReminderTimesDO times) {
    return new ReminderTimes().offered(times.offered()).daysBefore(times.daysBefore());
  }
}
