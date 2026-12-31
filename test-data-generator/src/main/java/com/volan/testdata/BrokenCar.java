package com.volan.testdata;

/** A car with one mistake; the text says which, for the name of the test. */
public record BrokenCar(String mistake, NewCar car) {

  @Override
  public String toString() {
    return mistake;
  }
}
