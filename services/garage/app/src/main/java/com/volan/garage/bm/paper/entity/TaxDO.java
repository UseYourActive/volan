package com.volan.garage.bm.paper.entity;

import java.util.List;

/**
 * What only a tax has.
 *
 * @param year the one it is for, which is not always the one in which it is paid
 * @param payments the parts it is paid in, empty when nobody says them
 */
public record TaxDO(int year, List<PaymentDO> payments) {

  public TaxDO {
    payments = List.copyOf(payments);
  }
}
