package com.volan.garage.bm.make.entity;

/**
 * Make and model as something says them, such as a car. Each of the four can be null.
 *
 * @param makeKey null when the make is only a typed text
 * @param modelKey null when the model is only a typed text
 */
public record ChoiceDO(String makeKey, String make, String modelKey, String model) {

  public boolean isEmpty() {
    return makeKey == null && make == null && modelKey == null && model == null;
  }
}
