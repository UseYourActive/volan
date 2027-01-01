package com.volan.garage.bm.takeover.boundary;

import com.volan.garage.bm.fill.boundary.FillBF;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import com.volan.garage.bm.takeover.control.ImportChangesBA;
import com.volan.garage.bm.takeover.entity.CountedImportDO;
import com.volan.garage.bm.takeover.entity.ImportRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/**
 * The only door to imports: what a person takes over from another app. The rules for an entry
 * belong to its feature, here is only what holds many of them together.
 */
@ApplicationScoped
public class TakeoverBF {

  private final FillBF fills;
  private final ImportChangesBA changes;

  public TakeoverBF(final FillBF fills, final ImportChangesBA changes) {
    this.fills = fills;
    this.changes = changes;
  }

  /** One finding for each entry, in their order. Saves nothing. */
  public List<FillFindingDO> check(
      final UUID carId, final String ownerId, final List<FillEntryDO> entries) {
    return fills.checkTakeover(carId, ownerId, entries);
  }

  public CountedImportDO add(final ImportRequestDO request) {
    return changes.add(request);
  }
}
