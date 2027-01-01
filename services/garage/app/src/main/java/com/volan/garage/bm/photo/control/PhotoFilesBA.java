package com.volan.garage.bm.photo.control;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.attachment.boundary.FileBF;
import com.volan.garage.bm.attachment.entity.ContentDO;
import com.volan.garage.bm.photo.entity.PhotoErrorCode;
import com.volan.garage.bm.photo.entity.PictureDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * Takes a picture in and hands it out. Each one takes one of the few places for files meanwhile,
 * and an upload is read before the transaction begins, so a slow one holds no connection to the
 * database.
 */
@ApplicationScoped
public class PhotoFilesBA {

  /** 3 MB. The contract and the route of the gateway name it too. */
  private static final int MOST_BYTES = 3 * 1024 * 1024;

  private final FileBF files;
  private final PhotoChangesBA changes;
  private final PhotoAccessBA access;

  public PhotoFilesBA(
      final FileBF files, final PhotoChangesBA changes, final PhotoAccessBA access) {
    this.files = files;
    this.changes = changes;
    this.access = access;
  }

  public UUID store(final UUID carId, final String ownerId, final InputStream body) {
    return files.receive(
        body, MOST_BYTES, file -> changes.store(carId, ownerId, PictureCleaningBA.clean(file)));
  }

  public ContentDO open(final UUID carId, final Consumer<Runnable> whenAnswered) {
    if (access.findIds(List.of(carId)).isEmpty()) {
      // Asked first, so that nobody waits for a place without need
      throw notFound(carId);
    }
    final PictureDO picture =
        files.read(() -> access.find(carId).orElseThrow(() -> notFound(carId)), whenAnswered);
    return new ContentDO(
        "photo." + picture.kind().extension(),
        picture.kind(),
        new ByteArrayInputStream(picture.content()));
  }

  private static NotFoundException notFound(final UUID carId) {
    return new NotFoundException(
        PhotoErrorCode.PHOTO_NOT_FOUND, "There is no picture of car " + carId);
  }
}
