package com.volan.garage.bm.paper.control;

import com.volan.commons.error.BusinessException;
import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperErrorCode;
import com.volan.garage.bm.paper.entity.PaymentDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;

/** The days on which the parts of a paper can be due. How many there can be, the contract says. */
@ApplicationScoped
public class PaperPaymentsBA {

  public void check(final PaperDetailsDO details) {
    final List<PaymentDO> payments = details.payments();
    for (int i = 1; i < payments.size(); i++) {
      if (!payments.get(i - 1).dueOn().isBefore(payments.get(i).dueOn())) {
        throw new InvalidFieldException(
            "payments", "must be sorted by dueOn, with each day only once");
      }
    }
    for (final PaymentDO payment : payments) {
      if (payment.dueOn().isBefore(details.validFrom())
          || payment.dueOn().isAfter(details.validUntil())) {
        throw new BusinessException(
            PaperErrorCode.PAYMENT_OUTSIDE_THE_PAPER,
            "A part is due before the first day of the paper or after the last one");
      }
    }
  }
}
