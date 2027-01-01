package com.volan.garage.bm.attachment.control;

import static com.volan.garage.generated.db.tables.TAttachment.T_ATTACHMENT;
import static org.jooq.impl.DSL.noCondition;

import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.AttachmentPageDO;
import com.volan.garage.bm.attachment.entity.EntryDO;
import com.volan.garage.bm.attachment.entity.EntryKind;
import com.volan.garage.bm.attachment.entity.FileDO;
import com.volan.garage.bm.attachment.entity.FileKind;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.jooq.SelectField;

/**
 * The queries on t_attachment. Each one asks for the car; whose that is, was checked before. Only
 * {@link #findContent} reads the content: every other query names its columns, because a list that
 * reads it would bring hundreds of megabytes into the memory.
 */
@ApplicationScoped
public class AttachmentAccessBA {

  private static final List<SelectField<?>> WITHOUT_CONTENT =
      List.of(
          T_ATTACHMENT.ATTACHMENT_ID,
          T_ATTACHMENT.POSITION,
          T_ATTACHMENT.PAPER_ID,
          T_ATTACHMENT.FILL_ID,
          T_ATTACHMENT.EXPENSE_ID,
          T_ATTACHMENT.KIND,
          T_ATTACHMENT.NAME,
          T_ATTACHMENT.SIZE_BYTES,
          T_ATTACHMENT.CONTENT_SHA256,
          T_ATTACHMENT.ADDED_AT);

  private final DSLContext db;

  public AttachmentAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** The unique key of the table refuses a second attachment with this key. */
  public AttachmentBE insert(
      final UUID carId,
      final String idempotencyKey,
      final EntryDO entry,
      final FileDO file,
      final byte[] content,
      final Instant addedAt) {
    return db.insertInto(T_ATTACHMENT)
        .set(T_ATTACHMENT.ATTACHMENT_ID, UUID.randomUUID())
        .set(T_ATTACHMENT.CAR_ID, carId)
        .set(T_ATTACHMENT.PAPER_ID, entry.idOf(EntryKind.PAPER))
        .set(T_ATTACHMENT.FILL_ID, entry.idOf(EntryKind.FILL))
        .set(T_ATTACHMENT.EXPENSE_ID, entry.idOf(EntryKind.EXPENSE))
        .set(T_ATTACHMENT.IDEMPOTENCY_KEY, idempotencyKey)
        .set(T_ATTACHMENT.KIND, file.kind().name())
        .set(T_ATTACHMENT.NAME, file.name())
        .set(T_ATTACHMENT.SIZE_BYTES, file.sizeBytes())
        .set(T_ATTACHMENT.CONTENT_SHA256, file.sha256())
        .set(T_ATTACHMENT.ADDED_AT, addedAt.atOffset(ZoneOffset.UTC))
        .set(T_ATTACHMENT.CONTENT, content)
        .returningResult(WITHOUT_CONTENT)
        .fetchSingle(AttachmentAccessBA::toAttachment);
  }

  public Optional<AttachmentBE> find(final UUID attachmentId, final UUID carId) {
    return db.select(WITHOUT_CONTENT)
        .from(T_ATTACHMENT)
        .where(isOf(attachmentId, carId))
        .fetchOptional(AttachmentAccessBA::toAttachment);
  }

  public Optional<AttachmentBE> findByKey(final UUID carId, final String idempotencyKey) {
    return db.select(WITHOUT_CONTENT)
        .from(T_ATTACHMENT)
        .where(T_ATTACHMENT.CAR_ID.eq(carId))
        .and(T_ATTACHMENT.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(AttachmentAccessBA::toAttachment);
  }

  public Optional<byte[]> findContent(final UUID attachmentId, final UUID carId) {
    return db.select(T_ATTACHMENT.CONTENT)
        .from(T_ATTACHMENT)
        .where(isOf(attachmentId, carId))
        .fetchOptional(T_ATTACHMENT.CONTENT);
  }

  public int count(final UUID carId, final EntryDO entry) {
    return db.fetchCount(T_ATTACHMENT, T_ATTACHMENT.CAR_ID.eq(carId).and(belongsTo(entry)));
  }

  /**
   * Newest first. One row more than asked for tells whether there is a next page.
   *
   * @param entry only those of this one; null for all of the car
   * @param after only those that were added before this position; null for the first page
   */
  public AttachmentPageDO findPage(
      final UUID carId, final EntryDO entry, final Long after, final int size) {
    final List<AttachmentBE> found =
        db.select(WITHOUT_CONTENT)
            .from(T_ATTACHMENT)
            .where(T_ATTACHMENT.CAR_ID.eq(carId))
            .and(entry == null ? noCondition() : belongsTo(entry))
            .and(after == null ? noCondition() : T_ATTACHMENT.POSITION.lt(after))
            .orderBy(T_ATTACHMENT.POSITION.desc())
            .limit(size + 1)
            .fetch(AttachmentAccessBA::toAttachment);
    final List<AttachmentBE> page = found.subList(0, Math.min(size, found.size()));
    return new AttachmentPageDO(page, found.size() > size ? page.getLast().position() : null);
  }

  /**
   * @return false when this car has no such attachment
   */
  public boolean delete(final UUID attachmentId, final UUID carId) {
    return db.deleteFrom(T_ATTACHMENT).where(isOf(attachmentId, carId)).execute() == 1;
  }

  private static Condition isOf(final UUID attachmentId, final UUID carId) {
    return T_ATTACHMENT.ATTACHMENT_ID.eq(attachmentId).and(T_ATTACHMENT.CAR_ID.eq(carId));
  }

  private static Condition belongsTo(final EntryDO entry) {
    return switch (entry.kind()) {
      case PAPER -> T_ATTACHMENT.PAPER_ID.eq(entry.id());
      case FILL -> T_ATTACHMENT.FILL_ID.eq(entry.id());
      case EXPENSE -> T_ATTACHMENT.EXPENSE_ID.eq(entry.id());
    };
  }

  private static AttachmentBE toAttachment(final Record row) {
    return new AttachmentBE(
        row.get(T_ATTACHMENT.ATTACHMENT_ID),
        row.get(T_ATTACHMENT.POSITION),
        EntryDO.exactlyOne(
            row.get(T_ATTACHMENT.PAPER_ID),
            row.get(T_ATTACHMENT.FILL_ID),
            row.get(T_ATTACHMENT.EXPENSE_ID)),
        new FileDO(
            FileKind.valueOf(row.get(T_ATTACHMENT.KIND)),
            row.get(T_ATTACHMENT.NAME),
            row.get(T_ATTACHMENT.SIZE_BYTES),
            row.get(T_ATTACHMENT.CONTENT_SHA256)),
        row.get(T_ATTACHMENT.ADDED_AT).toInstant());
  }
}
