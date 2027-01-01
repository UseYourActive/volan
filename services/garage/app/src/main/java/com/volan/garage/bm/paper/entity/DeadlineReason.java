package com.volan.garage.bm.paper.entity;

/** Why a day counts. On the same day the one that stands first here comes first. */
public enum DeadlineReason {
  /** A part is due that is not paid. */
  PAYMENT,
  /** The paper ends; for a tax it is the last day to pay it. */
  END
}
