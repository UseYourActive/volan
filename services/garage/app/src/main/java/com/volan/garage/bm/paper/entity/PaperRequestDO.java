package com.volan.garage.bm.paper.entity;

import java.util.UUID;

/** The wish to add a paper. */
public record PaperRequestDO(
    UUID carId, String ownerId, String idempotencyKey, PaperDetailsDO details) {

  /** The same content, so a repeated click and not another paper with a reused key. */
  public boolean asksFor(final PaperBE paper) {
    return details.equals(paper.details());
  }
}
