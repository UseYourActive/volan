package com.volan.garage.bm.car.entity;

/** What a person may do with a car that they may read. */
public enum CarRight {
  /** Everything */
  OWNER,
  /** The car is shared with them: they look, and are to add entries */
  ADD,
  /** The car is shared with them: they look only */
  READ
}
