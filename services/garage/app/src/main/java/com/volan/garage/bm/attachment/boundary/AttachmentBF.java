package com.volan.garage.bm.attachment.boundary;

import com.volan.garage.bm.attachment.control.AttachmentAccessBA;
import com.volan.garage.bm.attachment.control.AttachmentChangesBA;
import com.volan.garage.bm.attachment.control.AttachmentEntryBA;
import com.volan.garage.bm.attachment.control.AttachmentUploadBA;
import com.volan.garage.bm.attachment.control.ContentPlacesBA;
import com.volan.garage.bm.attachment.control.FileNameBA;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.AttachmentPageDO;
import com.volan.garage.bm.attachment.entity.AttachmentRequestDO;
import com.volan.garage.bm.attachment.entity.ContentDO;
import com.volan.garage.bm.attachment.entity.EntryDO;
import com.volan.garage.bm.car.boundary.CarBF;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.ByteArrayInputStream;
import java.util.UUID;
import java.util.function.Consumer;

/** The only door to attachments. The door to cars says whose they are. */
@ApplicationScoped
public class AttachmentBF {

  private final CarBF cars;
  private final AttachmentEntryBA entries;
  private final AttachmentUploadBA upload;
  private final AttachmentChangesBA changes;
  private final AttachmentAccessBA access;
  private final ContentPlacesBA places;
  private final FileNameBA names;

  public AttachmentBF(
      final CarBF cars,
      final AttachmentEntryBA entries,
      final AttachmentUploadBA upload,
      final AttachmentChangesBA changes,
      final AttachmentAccessBA access,
      final ContentPlacesBA places,
      final FileNameBA names) {
    this.cars = cars;
    this.entries = entries;
    this.upload = upload;
    this.changes = changes;
    this.access = access;
    this.places = places;
    this.names = names;
  }

  /**
   * @param entry only those of this paper, fill or expense; null for all of the car
   */
  public AttachmentPageDO list(
      final UUID carId,
      final String ownerId,
      final EntryDO entry,
      final Long after,
      final int size) {
    cars.get(carId, ownerId);
    if (entry != null) {
      entries.check(entry, carId, ownerId);
    }
    return access.findPage(carId, entry, after, size);
  }

  /** What the attachment is called for people, also when it came without a name. */
  public String nameOf(final AttachmentBE attachment) {
    return names.shown(attachment);
  }

  /** The car is asked before the file is read, so a stranger cannot fill the memory. */
  public AttachmentBE add(final AttachmentRequestDO request) {
    cars.get(request.carId(), request.ownerId());
    return upload.add(request);
  }

  /**
   * @param whenAnswered gets what has to run once the answer is sent or has failed: until then the
   *     content takes a place in the memory. It is called before the waiting for a place begins
   */
  public ContentDO open(
      final UUID attachmentId,
      final UUID carId,
      final String ownerId,
      final Consumer<Runnable> whenAnswered) {
    cars.get(carId, ownerId);
    final AttachmentBE attachment =
        access
            .find(attachmentId, carId)
            .orElseThrow(() -> AttachmentChangesBA.notFound(attachmentId));
    final byte[] content =
        places.read(
            () ->
                access
                    .findContent(attachmentId, carId)
                    .orElseThrow(() -> AttachmentChangesBA.notFound(attachmentId)),
            whenAnswered);
    return new ContentDO(
        names.shown(attachment), attachment.file().kind(), new ByteArrayInputStream(content));
  }

  public void delete(final UUID attachmentId, final UUID carId, final String ownerId) {
    changes.delete(attachmentId, carId, ownerId);
  }
}
