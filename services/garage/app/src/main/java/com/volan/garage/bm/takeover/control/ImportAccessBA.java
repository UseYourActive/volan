package com.volan.garage.bm.takeover.control;

import static com.volan.garage.generated.db.tables.TImport.T_IMPORT;

import com.volan.garage.bm.takeover.entity.ImportBE;
import com.volan.garage.bm.takeover.entity.ImportKind;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;

/** The queries on t_import. Each one asks for the car; whose that is, was checked before. */
@ApplicationScoped
public class ImportAccessBA {

  private final DSLContext db;

  public ImportAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** The unique key of the table refuses a second import with this key. */
  public void insert(final ImportBE done, final UUID carId, final String idempotencyKey) {
    db.insertInto(T_IMPORT)
        .set(T_IMPORT.IMPORT_ID, done.id())
        .set(T_IMPORT.CAR_ID, carId)
        .set(T_IMPORT.IDEMPOTENCY_KEY, idempotencyKey)
        .set(T_IMPORT.KIND, done.kind().name())
        .set(T_IMPORT.CONTENT_HASH, done.contentHash())
        .set(T_IMPORT.IMPORTED_AT, done.importedAt().atOffset(ZoneOffset.UTC))
        .execute();
  }

  public Optional<ImportBE> findByKey(final UUID carId, final String idempotencyKey) {
    return db.selectFrom(T_IMPORT)
        .where(T_IMPORT.CAR_ID.eq(carId))
        .and(T_IMPORT.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(
            row ->
                new ImportBE(
                    row.get(T_IMPORT.IMPORT_ID),
                    ImportKind.valueOf(row.get(T_IMPORT.KIND)),
                    row.get(T_IMPORT.CONTENT_HASH),
                    row.get(T_IMPORT.IMPORTED_AT).toInstant()));
  }
}
