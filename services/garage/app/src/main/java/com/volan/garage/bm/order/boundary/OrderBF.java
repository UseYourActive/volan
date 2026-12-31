package com.volan.garage.bm.order.boundary;

import com.volan.commons.error.ConflictException;
import com.volan.garage.bm.order.control.OrderAccessBA;
import com.volan.garage.bm.order.control.OrderChangesBA;
import com.volan.garage.bm.order.control.OrderFlagsBA;
import com.volan.garage.bm.order.control.OrderPricingBA;
import com.volan.garage.bm.order.entity.OrderBE;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderPageDO;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.bm.order.entity.RequesterDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/**
 * The only door to orders. It has no transaction of its own: placing an order asks the catalog, and
 * a database connection must not wait for another system.
 */
@ApplicationScoped
public class OrderBF {

  private final OrderPricingBA pricing;
  private final OrderChangesBA changes;
  private final OrderAccessBA access;
  private final OrderFlagsBA flags;

  public OrderBF(
      final OrderPricingBA pricing,
      final OrderChangesBA changes,
      final OrderAccessBA access,
      final OrderFlagsBA flags) {
    this.pricing = pricing;
    this.changes = changes;
    this.access = access;
    this.flags = flags;
  }

  public OrderBE place(final OrderRequestDO request) {
    final List<OrderItemBE> items = pricing.price(request);
    return changes.place(request, items);
  }

  /** A foreign order looks like no order: the answer tells nobody that it exists. */
  public OrderBE get(final UUID orderId, final RequesterDO requester) {
    return access
        .find(orderId)
        .filter(requester::maySee)
        .orElseThrow(() -> OrderChangesBA.notFound(orderId));
  }

  public OrderPageDO list(final RequesterDO requester, final Long after, final int size) {
    return access.findPage(requester.userId(), after, size);
  }

  public OrderBE cancel(final UUID orderId, final RequesterDO requester) {
    if (!flags.cancellationIsOpen()) {
      throw new ConflictException(
          OrderErrorCode.CANCELLATION_SWITCHED_OFF, "Orders cannot be cancelled at the moment");
    }
    return changes.cancel(orderId, requester);
  }

  public void shipped(final UUID eventId, final UUID orderId) {
    changes.shipped(eventId, orderId);
  }
}
