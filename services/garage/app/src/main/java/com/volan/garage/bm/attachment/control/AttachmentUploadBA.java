package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.AttachmentErrorCode;
import com.volan.garage.bm.attachment.entity.AttachmentRequestDO;
import com.volan.garage.bm.attachment.entity.FileDO;
import com.volan.garage.bm.attachment.entity.FileKind;
import jakarta.enterprise.context.ApplicationScoped;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Takes a file in. It is read and looked at before the transaction begins, so a slow upload holds
 * no connection to the database.
 */
@ApplicationScoped
public class AttachmentUploadBA {

  private final ContentPlacesBA places;
  private final FileReadingBA reading;
  private final FileNameBA names;
  private final AttachmentChangesBA changes;

  public AttachmentUploadBA(
      final ContentPlacesBA places,
      final FileReadingBA reading,
      final FileNameBA names,
      final AttachmentChangesBA changes) {
    this.places = places;
    this.reading = reading;
    this.names = names;
    this.changes = changes;
  }

  public AttachmentBE add(final AttachmentRequestDO request) {
    final String name = names.clean(request.encodedName());
    final Runnable giveBack = places.take();
    try {
      final byte[] content = reading.read(request.body());
      return changes.add(request, describe(name, content), content);
    } finally {
      giveBack.run();
    }
  }

  private static FileDO describe(final String name, final byte[] content) {
    final FileKind kind =
        FileKind.of(content)
            .orElseThrow(
                () ->
                    new BusinessException(
                        AttachmentErrorCode.FILE_KIND_NOT_ALLOWED,
                        "Only JPEG, PNG and PDF are kept"));
    return new FileDO(kind, name, content.length, sha256(content));
  }

  private static String sha256(final byte[] content) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
    } catch (final NoSuchAlgorithmException e) {
      throw new IllegalStateException("Every Java has SHA-256", e);
    }
  }
}
