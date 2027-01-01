package com.volan.garage.testing;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.List;

/** What people do with their reminders in the tests. */
public final class ReminderSteps {

  public static final String REMINDERS = "/garage/v1/reminders";

  public static final String TIMES = "/garage/v1/reminder-times";

  private ReminderSteps() {}

  public static ValidatableResponse listReminders(final RequestSpecification who) {
    return who.get(REMINDERS).then();
  }

  public static ValidatableResponse markSeen(
      final RequestSpecification who, final Object reminderId) {
    return who.put(REMINDERS + "/" + reminderId + "/seen").then();
  }

  public static ValidatableResponse reminderTimes(final RequestSpecification who) {
    return who.get(TIMES).then();
  }

  /**
   * @param body as it is sent, so that it can be wrong
   */
  public static ValidatableResponse sendTimes(final RequestSpecification who, final String body) {
    return who.contentType(ContentType.JSON).body(body).put(TIMES).then();
  }

  public static void remind(final String owner, final Integer... daysBefore) {
    sendTimes(CarSteps.member(owner), "{\"daysBefore\":" + List.of(daysBefore) + "}")
        .statusCode(200);
  }
}
