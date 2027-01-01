package com.volan.garage.bm.attachment.entity;

import java.io.InputStream;
import java.util.UUID;

/**
 * The wish to keep a file.
 *
 * @param encodedName as the contract sends it, or null
 * @param body the file, not read yet
 */
public record AttachmentRequestDO(
    UUID carId,
    String ownerId,
    String idempotencyKey,
    EntryDO entry,
    String encodedName,
    InputStream body) {

  /** The same content, so a repeated click and not another attachment with a reused key. */
  public boolean asksFor(final FileDO file, final AttachmentBE attachment) {
    return entry.equals(attachment.entry()) && file.equals(attachment.file());
  }
}
