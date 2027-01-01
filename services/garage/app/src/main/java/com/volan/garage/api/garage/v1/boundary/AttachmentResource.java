package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.attachment.boundary.AttachmentBF;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.AttachmentRequestDO;
import com.volan.garage.bm.attachment.entity.EntryDO;
import com.volan.garage.bm.attachment.entity.EntryKind;
import com.volan.garage.generated.contract.garage.v1.AttachmentsApi;
import com.volan.garage.generated.contract.garage.v1.model.Attachment;
import com.volan.garage.generated.contract.garage.v1.model.AttachmentKind;
import com.volan.garage.generated.contract.garage.v1.model.AttachmentPage;
import io.vertx.ext.web.RoutingContext;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.io.InputStream;
import java.time.ZoneOffset;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/attachments")
@RolesAllowed("member")
public class AttachmentResource implements AttachmentsApi {

  private final AttachmentBF attachments;
  private final JsonWebToken token;
  private final RoutingContext context;

  public AttachmentResource(
      final AttachmentBF attachments, final JsonWebToken token, final RoutingContext context) {
    this.attachments = attachments;
    this.token = token;
    this.context = context;
  }

  @Override
  @Status(201)
  public Attachment addAttachment(
      final UUID carId,
      final String idempotencyKey,
      final InputStream body,
      final String paperId,
      final String fillId,
      final String expenseId,
      final String attachmentName) {
    final var entry = EntryDO.exactlyOne(toId(paperId), toId(fillId), toId(expenseId));
    final var added =
        attachments.add(
            new AttachmentRequestDO(
                carId, token.getSubject(), idempotencyKey, entry, attachmentName, body));
    context
        .response()
        .putHeader(
            HttpHeaders.LOCATION, CarResource.PATH + "/" + carId + "/attachments/" + added.id());
    return toContract(added);
  }

  @Override
  public AttachmentPage listAttachments(
      final UUID carId,
      final String paperId,
      final String fillId,
      final String expenseId,
      final Long after,
      final Integer size) {
    final var entry = EntryDO.atMostOne(toId(paperId), toId(fillId), toId(expenseId));
    final var page = attachments.list(carId, token.getSubject(), entry, after, size);
    return new AttachmentPage()
        .attachments(page.attachments().stream().map(this::toContract).toList())
        .nextAfter(page.nextAfter());
  }

  @Override
  public InputStream getAttachmentContent(final UUID carId, final UUID attachmentId) {
    return new FileAnswer(
        attachments.open(attachmentId, carId, token.getSubject(), this::whenAnswered));
  }

  /**
   * Vert.x never calls a handler that comes after the connection was closed, so look afterwards.
   */
  private void whenAnswered(final Runnable work) {
    context.addEndHandler(_ -> work.run());
    if (context.response().closed()) {
      work.run();
    }
  }

  @Override
  public void deleteAttachment(final UUID carId, final UUID attachmentId) {
    attachments.delete(attachmentId, carId, token.getSubject());
  }

  /** The contract has checked its form. As a UUID in the contract a wrong one would answer 404. */
  private static UUID toId(final String text) {
    return text == null ? null : UUID.fromString(text);
  }

  private Attachment toContract(final AttachmentBE attachment) {
    final var entry = attachment.entry();
    final var file = attachment.file();
    return new Attachment()
        .attachmentId(attachment.id())
        .paperId(entry.idOf(EntryKind.PAPER))
        .fillId(entry.idOf(EntryKind.FILL))
        .expenseId(entry.idOf(EntryKind.EXPENSE))
        .kind(AttachmentKind.fromValue(file.kind().name()))
        .name(attachments.nameOf(attachment))
        .sizeBytes(file.sizeBytes())
        .addedAt(attachment.addedAt().atOffset(ZoneOffset.UTC));
  }
}
