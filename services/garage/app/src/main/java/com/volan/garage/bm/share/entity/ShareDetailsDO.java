package com.volan.garage.bm.share.entity;

/**
 * What the owner says about a sharing.
 *
 * @param name what the owner calls the person; personal
 */
public record ShareDetailsDO(String name, ShareRight right) {

  /** Without the name, so that it cannot get into a log by accident. */
  @Override
  public String toString() {
    return "ShareDetailsDO[right=" + right + "]";
  }
}
