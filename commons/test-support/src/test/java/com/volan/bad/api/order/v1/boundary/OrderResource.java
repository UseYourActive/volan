package com.volan.bad.api.order.v1.boundary;

import com.volan.bad.bm.order.control.PriceRules;
import com.volan.bad.integration.catalog.control.CatalogGateway;

/** No @Path, reaches into control and past the rules to another system. */
public class OrderResource {

  PriceRules rules;
  CatalogGateway catalog;
}
