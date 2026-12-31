package com.volan.good.bm.invoice.control;

import com.volan.good.bm.order.boundary.OrderFacade;
import com.volan.good.generated.db.TInvoice;
import java.time.Clock;

public class InvoiceRepository {

  public String write(final OrderFacade orders, final Clock clock) {
    return TInvoice.TABLE.getName() + orders.get(clock);
  }
}
