package com.volan.garage.bm.share.entity;

/**
 * A new sharing with its code, which nobody can find out later.
 *
 * @param code whoever has it gets the car
 */
public record NewShareDO(ShareBE share, String code) {

  /** Without the code, so that it cannot get into a log by accident. */
  @Override
  public String toString() {
    return "NewShareDO[share=" + share + "]";
  }
}
