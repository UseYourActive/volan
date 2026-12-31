package com.volan.garage.bm.order.boundary;

import com.volan.commons.error.ConflictException;
import com.volan.garage.bm.order.control.OrderChanges;
import com.volan.garage.bm.order.control.OrderFlags;
import com.volan.garage.bm.order.control.OrderPricing;
import com.volan.garage.bm.order.control.OrderRepository;
import com.volan.garage.bm.order.entity.Order;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItem;
import com.volan.garage.bm.order.entity.OrderPage;
import com.volan.garage.bm.order.entity.OrderRequest;
import com.volan.garage.bm.order.entity.Requester;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/**
 * The only door to orders. It has no transaction of its own: placing an order asks the catalog, and
 * a database connection must not wait for another system.
 */
@ApplicationScoped
public class OrderFacade {

  private final OrderPricing pricing;
  private final OrderChanges changes;
  private final OrderRepository repository;
  private final OrderFlags flags;

  public OrderFacade(
      final OrderPricing pricing,
      final OrderChanges changes,
      final OrderRepository repository,
      final OrderFlags flags) {
    this.pricing = pricing;
    this.changes = changes;
    this.repository = repository;
    this.flags = flags;
  }

  public Order place(final OrderRequest request) {
    final List<OrderItem> items = pricing.price(request);
    return changes.place(request, items);
  }

  /** A foreign order looks like no order: the answer tells nobody that it exists. */
  public Order get(final UUID orderId, final Requester requester) {
    return repository
        .find(orderId)
        .filter(requester::maySee)
        .orElseThrow(() -> OrderChanges.notFound(orderId));
  }

  public OrderPage list(final Requester requester, final Long after, final int size) {
    return repository.findPage(requester.userId(), after, size);
  }

  public Order cancel(final UUID orderId, final Requester requester) {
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
