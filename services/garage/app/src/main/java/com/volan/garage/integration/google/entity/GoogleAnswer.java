package com.volan.garage.integration.google.entity;

/** What an answer of Google, or none, means for a message. */
public enum GoogleAnswer {
  SENT,
  /** The app is gone from the phone, or has another address by now. */
  ADDRESS_UNKNOWN,
  /** Something in this one message is wrong; others may go through. */
  REFUSED,
  /** Our key or our project is wrong, which says nothing about the phone. */
  NO_ACCESS,
  /** No usable answer, or too many messages. */
  AWAY
}
