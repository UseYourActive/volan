package com.volan.bad.bm.invoice.control;

import com.volan.bad.bm.order.control.PriceRules;
import com.volan.bad.generated.db.TOrder;

/** Uses the table of another feature and closes a circle. */
public class InvoiceWriter {

  PriceRules rules;
  Object table = TOrder.TABLE;
}
