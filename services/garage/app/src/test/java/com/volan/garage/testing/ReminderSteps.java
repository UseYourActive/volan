package com.volan.garage.testing;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** What people do with their reminders in the tests. */
public final class ReminderSteps {

  public static final String REMINDERS = "/garage/v1/reminders";

  private ReminderSteps() {}

  public static ValidatableResponse listReminders(final RequestSpecification who) {
    return who.get(REMINDERS).then();
  }

  public static ValidatableResponse markSeen(
      final RequestSpecification who, final Object reminderId) {
    return who.put(REMINDERS + "/" + reminderId + "/seen").then();
  }
}
