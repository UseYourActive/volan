package com.volan.garage.bm.attachment.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record AttachmentPageDO(List<AttachmentBE> attachments, Long nextAfter) {

  public AttachmentPageDO {
    attachments = List.copyOf(attachments);
  }
}
