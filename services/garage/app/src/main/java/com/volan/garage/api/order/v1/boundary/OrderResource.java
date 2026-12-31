package com.volan.garage.api.order.v1.boundary;

import com.volan.commons.web.Audited;
import com.volan.commons.web.Status;
import com.volan.garage.bm.order.boundary.OrderBF;
import com.volan.garage.bm.order.entity.OrderBE;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.bm.order.entity.RequesterDO;
import com.volan.garage.generated.contract.orders.v1.OrdersApi;
import com.volan.garage.generated.contract.orders.v1.model.Order;
import com.volan.garage.generated.contract.orders.v1.model.OrderItem;
import com.volan.garage.generated.contract.orders.v1.model.OrderPage;
import com.volan.garage.generated.contract.orders.v1.model.PlaceOrder;
import io.quarkus.security.identity.SecurityIdentity;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.time.ZoneOffset;
import java.util.UUID;

/** Translates between the contract and our own words. It decides nothing. */
@Path(OrderResource.PATH)
@RolesAllowed({"customer", "support"})
public class OrderResource implements OrdersApi {

  static final String PATH = "/orders/v1/orders";

  private static final String SUPPORT = "support";

  private final OrderBF orders;
  private final SecurityIdentity identity;
  private final HttpServerResponse response;

  public OrderResource(
      final OrderBF orders, final SecurityIdentity identity, final HttpServerResponse response) {
    this.orders = orders;
    this.identity = identity;
    this.response = response;
  }

  @Override
  @Status(201)
  @RolesAllowed("customer")
  public Order placeOrder(final String idempotencyKey, final PlaceOrder request) {
    final var order =
        orders.place(
            new OrderRequestDO(
                requester().userId(),
                idempotencyKey,
                request.getItems().stream()
                    .map(item -> new OrderRequestDO.Line(item.getSku(), item.getQuantity()))
                    .toList()));
    response.putHeader(HttpHeaders.LOCATION, PATH + "/" + order.id());
    return toContract(order);
  }

  @Override
  public Order getOrder(final UUID orderId) {
    return toContract(orders.get(orderId, requester()));
  }

  @Override
  public OrderPage listOrders(final Long after, final Integer size) {
    final var page = orders.list(requester(), after, size);
    return new OrderPage()
        .orders(page.orders().stream().map(OrderResource::toContract).toList())
        .nextAfter(page.nextAfter());
  }

  @Override
  @Audited
  public Order cancelOrder(final UUID orderId) {
    return toContract(orders.cancel(orderId, requester()));
  }

  private RequesterDO requester() {
    return new RequesterDO(identity.getPrincipal().getName(), identity.hasRole(SUPPORT));
  }

  private static Order toContract(final OrderBE order) {
    return new Order()
        .orderId(order.id())
        .customerId(order.customerId())
        .status(Order.StatusEnum.fromValue(order.status().name()))
        .totalCents(order.totalCents())
        .placedAt(order.placedAt().atOffset(ZoneOffset.UTC))
        .items(
            order.items().stream()
                .map(
                    item ->
                        new OrderItem()
                            .sku(item.sku())
                            .quantity(item.quantity())
                            .unitPriceCents(item.unitPriceCents()))
                .toList());
  }
}
