package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.AttachmentErrorCode;
import com.volan.garage.bm.attachment.entity.AttachmentRequestDO;
import com.volan.garage.bm.attachment.entity.FileDO;
import com.volan.garage.bm.car.boundary.CarBF;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of an attachment, each in one transaction. It begins with {@link
 * CarBF#getForChange}, which lets changes of the same car wait for each other: so looking for the
 * key and counting is enough. The log gets numbers, kind and size, never the name.
 */
@ApplicationScoped
@Transactional
public class AttachmentChangesBA {

  private static final Logger LOG = Logger.getLogger(AttachmentChangesBA.class);
  private static final int MOST_OF_AN_ENTRY = 5;

  private final CarBF cars;
  private final AttachmentEntryBA entries;
  private final AttachmentAccessBA access;
  private final Clock clock;

  public AttachmentChangesBA(
      final CarBF cars,
      final AttachmentEntryBA entries,
      final AttachmentAccessBA access,
      final Clock clock) {
    this.cars = cars;
    this.entries = entries;
    this.access = access;
    this.clock = clock;
  }

  /** A repeated click gets the first attachment, also when its entry is full by now. */
  public AttachmentBE add(
      final AttachmentRequestDO request, final FileDO file, final byte[] content) {
    final UUID carId = cars.getForChange(request.carId(), request.ownerId()).id();
    entries.check(request.entry(), carId, request.ownerId());
    final Optional<AttachmentBE> earlier = access.findByKey(carId, request.idempotencyKey());
    if (earlier.isPresent()) {
      return repeated(request, file, earlier.get());
    }
    if (access.count(carId, request.entry()) >= MOST_OF_AN_ENTRY) {
      throw new ConflictException(
          AttachmentErrorCode.TOO_MANY_ATTACHMENTS,
          "A paper, fill or expense has at most " + MOST_OF_AN_ENTRY + " attachments");
    }
    final AttachmentBE added =
        access.insert(
            carId, request.idempotencyKey(), request.entry(), file, content, clock.instant());
    LOG.infof(
        "Attachment %s of car %s was added: %s, %d bytes",
        added.id(), carId, file.kind(), file.sizeBytes());
    return added;
  }

  private static AttachmentBE repeated(
      final AttachmentRequestDO request, final FileDO file, final AttachmentBE earlier) {
    if (!request.asksFor(file, earlier)) {
      throw new ConflictException(
          AttachmentErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to another attachment");
    }
    return earlier;
  }

  public void delete(final UUID attachmentId, final UUID carId, final String ownerId) {
    cars.getForChange(carId, ownerId);
    if (!access.delete(attachmentId, carId)) {
      throw notFound(attachmentId);
    }
    LOG.infof("Attachment %s of car %s was deleted", attachmentId, carId);
  }

  /** The same for an attachment of another car: that it exists is not said. */
  public static NotFoundException notFound(final UUID attachmentId) {
    return new NotFoundException(
        AttachmentErrorCode.ATTACHMENT_NOT_FOUND, "There is no attachment " + attachmentId);
  }
}
