package com.volan.garage.bm.takeover.entity;

import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.utils.Sha256;
import java.util.List;
import java.util.UUID;

/** The wish to take over many fills. */
public record ImportRequestDO(
    UUID carId, String ownerId, String idempotencyKey, List<FillEntryDO> fills) {

  public ImportRequestDO {
    fills = List.copyOf(fills);
  }

  /**
   * Tells a repeated click from another import with a reused key. The text of a record names all
   * its fields, so none is forgotten when one is added. A repeat right across such a release is
   * refused as another import, which saves nothing twice.
   */
  public String contentHash() {
    return Sha256.of(fills.toString());
  }
}
