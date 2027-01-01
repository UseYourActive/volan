package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.ReminderList;
import io.restassured.response.Response;
import java.util.UUID;

/** What members do with their reminders, as a client of the running service does it. */
public final class CarReminders {

  public static final String PATH = "/garage/v1/reminders";

  private CarReminders() {}

  public static ReminderList get(final String name) {
    return Cars.member(name).get(PATH).then().statusCode(200).extract().as(ReminderList.class);
  }

  public static Response markSeen(final String name, final UUID reminderId) {
    return Cars.member(name).put(pathOfSeen(reminderId));
  }

  public static String pathOfSeen(final UUID reminderId) {
    return PATH + "/" + reminderId + "/seen";
  }
}
