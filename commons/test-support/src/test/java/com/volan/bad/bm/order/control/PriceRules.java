package com.volan.bad.bm.order.control;

import com.volan.bad.api.order.v1.boundary.OrderResource;
import com.volan.bad.bm.invoice.control.InvoiceWriter;
import com.volan.bad.bm.order.boundary.OrderRepository;
import com.volan.bad.generated.db.TOrder;
import jakarta.inject.Inject;
import java.time.Instant;

/** Breaks the direction, the border of the feature, injection and the clock. */
public class PriceRules {

  @Inject OrderRepository repository;
  OrderResource resource;
  InvoiceWriter invoices;
  Object table = TOrder.TABLE;
  Instant now = Instant.now();
}
