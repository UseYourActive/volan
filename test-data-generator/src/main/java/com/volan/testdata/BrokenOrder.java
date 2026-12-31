package com.volan.testdata;

/** An order with one mistake; the text says which, for the name of the test. */
public record BrokenOrder(String mistake, NewOrder order) {

  @Override
  public String toString() {
    return mistake;
  }
}
