package com.volan.garage.bm.paper.entity;

public enum InspectionResult {
  PASSED,
  /** It ends on the day it was done, so it never replaces one that is still good. */
  FAILED,
  /** A new car whose first inspection is still to come. */
  NOT_YET_INSPECTED
}
