package com.volan.garage.bm.order.control;

import static com.volan.garage.generated.db.tables.TOrder.T_ORDER;
import static com.volan.garage.generated.db.tables.TOrderItem.T_ORDER_ITEM;
import static org.jooq.Records.mapping;
import static org.jooq.impl.DSL.multiset;
import static org.jooq.impl.DSL.noCondition;
import static org.jooq.impl.DSL.select;

import com.volan.garage.bm.order.entity.OrderBE;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderPageDO;
import com.volan.garage.bm.order.entity.OrderStatus;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;

/** The queries on t_order and t_order_item. */
@ApplicationScoped
public class OrderAccessBA {

  /** The items come with their order in one question to the database. */
  private static final Field<List<OrderItemBE>> ITEMS =
      multiset(
              select(T_ORDER_ITEM.SKU, T_ORDER_ITEM.QUANTITY, T_ORDER_ITEM.UNIT_PRICE_CENTS)
                  .from(T_ORDER_ITEM)
                  .where(T_ORDER_ITEM.ORDER_ID.eq(T_ORDER.ORDER_ID))
                  .orderBy(T_ORDER_ITEM.LINE_NO))
          .as("items")
          .convertFrom(rows -> rows.map(mapping(OrderItemBE::new)));

  private final DSLContext db;

  public OrderAccessBA(final DSLContext db) {
    this.db = db;
  }

  /**
   * The unique key decides, not a look before.
   *
   * @return false when this customer used the key before; then nothing was written
   */
  public boolean insert(final OrderBE order, final String idempotencyKey) {
    final int written =
        db.insertInto(T_ORDER)
            .set(T_ORDER.ORDER_ID, order.id())
            .set(T_ORDER.CUSTOMER_ID, order.customerId())
            .set(T_ORDER.IDEMPOTENCY_KEY, idempotencyKey)
            .set(T_ORDER.STATUS, order.status().name())
            .set(T_ORDER.PLACED_AT, order.placedAt().atOffset(ZoneOffset.UTC))
            .onConflict(T_ORDER.CUSTOMER_ID, T_ORDER.IDEMPOTENCY_KEY)
            .doNothing()
            .execute();
    if (written == 0) {
      return false;
    }
    db.batch(
            IntStream.range(0, order.items().size())
                .mapToObj(
                    line -> {
                      final OrderItemBE item = order.items().get(line);
                      return db.insertInto(T_ORDER_ITEM)
                          .set(T_ORDER_ITEM.ORDER_ID, order.id())
                          .set(T_ORDER_ITEM.LINE_NO, line)
                          .set(T_ORDER_ITEM.SKU, item.sku())
                          .set(T_ORDER_ITEM.QUANTITY, item.quantity())
                          .set(T_ORDER_ITEM.UNIT_PRICE_CENTS, item.unitPriceCents());
                    })
                .toList())
        .execute();
    return true;
  }

  public Optional<OrderBE> find(final UUID orderId) {
    return findOne(T_ORDER.ORDER_ID.eq(orderId));
  }

  public Optional<OrderBE> findByKey(final String customerId, final String idempotencyKey) {
    return findOne(
        T_ORDER.CUSTOMER_ID.eq(customerId).and(T_ORDER.IDEMPOTENCY_KEY.eq(idempotencyKey)));
  }

  /** Nobody else can change the order until the transaction ends. */
  public Optional<OrderBE> findForChange(final UUID orderId) {
    db.selectOne().from(T_ORDER).where(T_ORDER.ORDER_ID.eq(orderId)).forUpdate().execute();
    return find(orderId);
  }

  public void updateStatus(final UUID orderId, final OrderStatus status) {
    db.update(T_ORDER)
        .set(T_ORDER.STATUS, status.name())
        .where(T_ORDER.ORDER_ID.eq(orderId))
        .execute();
  }

  /** Newest first. One row more than asked for tells whether there is a next page. */
  public OrderPageDO findPage(final String customerId, final Long after, final int size) {
    final var rows =
        db.select(T_ORDER.fields())
            .select(ITEMS)
            .from(T_ORDER)
            .where(T_ORDER.CUSTOMER_ID.eq(customerId))
            .and(after == null ? noCondition() : T_ORDER.POSITION.lt(after))
            .orderBy(T_ORDER.POSITION.desc())
            .limit(size + 1)
            .fetch();
    final var page = rows.subList(0, Math.min(size, rows.size()));
    return new OrderPageDO(
        page.stream().map(OrderAccessBA::toOrder).toList(),
        rows.size() > size ? page.getLast().get(T_ORDER.POSITION) : null);
  }

  private Optional<OrderBE> findOne(final Condition condition) {
    return db.select(T_ORDER.fields())
        .select(ITEMS)
        .from(T_ORDER)
        .where(condition)
        .fetchOptional(OrderAccessBA::toOrder);
  }

  private static OrderBE toOrder(final Record row) {
    return new OrderBE(
        row.get(T_ORDER.ORDER_ID),
        row.get(T_ORDER.CUSTOMER_ID),
        OrderStatus.valueOf(row.get(T_ORDER.STATUS)),
        row.get(T_ORDER.PLACED_AT).toInstant(),
        row.get(ITEMS));
  }
}
