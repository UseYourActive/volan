package com.volan.good.bm.invoice.control;

import com.volan.good.bm.order.boundary.OrderBF;
import com.volan.good.generated.db.TInvoice;
import java.time.Clock;

public class InvoiceAccessBA {

  public String write(final OrderBF orders, final Clock clock) {
    return TInvoice.TABLE.getName() + orders.get(clock);
  }
}
