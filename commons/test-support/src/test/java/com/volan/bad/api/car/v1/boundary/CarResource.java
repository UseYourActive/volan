package com.volan.bad.api.car.v1.boundary;

import com.volan.bad.bm.car.control.CostRules;
import com.volan.bad.integration.makelist.control.MakeListESI;

/** No @Path, reaches into control and past the rules to another system. */
public class CarResource {

  CostRules rules;
  MakeListESI makes;
}
