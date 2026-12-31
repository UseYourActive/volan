package com.volan.garage.bm.car.control;

import static com.volan.garage.generated.db.tables.TCar.T_CAR;
import static org.jooq.impl.DSL.noCondition;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarPageDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.ZoneOffset;
import java.util.Optional;
import org.jooq.DSLContext;
import org.jooq.Record;

/** The queries on t_car. Each one asks for the owner, so nobody gets the car of another person. */
@ApplicationScoped
public class CarAccessBA {

  private final DSLContext db;

  public CarAccessBA(final DSLContext db) {
    this.db = db;
  }

  /**
   * The unique key decides, not a look before.
   *
   * @return false when this owner used the key before; then nothing was written
   */
  public boolean insert(final CarBE car, final String idempotencyKey) {
    return db.insertInto(T_CAR)
            .set(T_CAR.CAR_ID, car.id())
            .set(T_CAR.OWNER_ID, car.ownerId())
            .set(T_CAR.IDEMPOTENCY_KEY, idempotencyKey)
            .set(T_CAR.NAME, car.name())
            .set(T_CAR.PLATE, car.plate())
            .set(T_CAR.CREATED_AT, car.createdAt().atOffset(ZoneOffset.UTC))
            .onConflict(T_CAR.OWNER_ID, T_CAR.IDEMPOTENCY_KEY)
            .doNothing()
            .execute()
        == 1;
  }

  public Optional<CarBE> findByKey(final String ownerId, final String idempotencyKey) {
    return db.selectFrom(T_CAR)
        .where(T_CAR.OWNER_ID.eq(ownerId))
        .and(T_CAR.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(CarAccessBA::toCar);
  }

  /** Newest first. One row more than asked for tells whether there is a next page. */
  public CarPageDO findPage(final String ownerId, final Long after, final int size) {
    final var rows =
        db.selectFrom(T_CAR)
            .where(T_CAR.OWNER_ID.eq(ownerId))
            .and(after == null ? noCondition() : T_CAR.POSITION.lt(after))
            .orderBy(T_CAR.POSITION.desc())
            .limit(size + 1)
            .fetch();
    final var page = rows.subList(0, Math.min(size, rows.size()));
    return new CarPageDO(
        page.stream().map(CarAccessBA::toCar).toList(),
        rows.size() > size ? page.getLast().get(T_CAR.POSITION) : null);
  }

  private static CarBE toCar(final Record row) {
    return new CarBE(
        row.get(T_CAR.CAR_ID),
        row.get(T_CAR.OWNER_ID),
        row.get(T_CAR.NAME),
        row.get(T_CAR.PLATE),
        row.get(T_CAR.CREATED_AT).toInstant());
  }
}
