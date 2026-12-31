package com.volan.garage.bm.order.control;

import com.volan.commons.flags.Flags;
import jakarta.enterprise.context.ApplicationScoped;

/**
 * The switches of this feature, each with one method, so that removing a flag means removing a
 * method and following the compiler. Names and purpose are in the access feature-flags.
 */
@ApplicationScoped
public class OrderFlagsBA {

  static final String CANCELLATION = "order-cancellation";

  private final Flags flags;

  public OrderFlagsBA(final Flags flags) {
    this.flags = flags;
  }

  /** Customers keep what they could always do when nobody can tell whether it is switched off. */
  public boolean cancellationIsOpen() {
    return flags.isOn(CANCELLATION, true);
  }
}
