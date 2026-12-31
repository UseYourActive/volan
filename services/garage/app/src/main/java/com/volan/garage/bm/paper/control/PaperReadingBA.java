package com.volan.garage.bm.paper.control;

import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperPageDO;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/**
 * Shows papers and which of them are current. That is never stored, so a change shows in the next
 * answer.
 */
@ApplicationScoped
public class PaperReadingBA {

  private final PaperAccessBA access;
  private final PaperCurrentBA current;

  public PaperReadingBA(final PaperAccessBA access, final PaperCurrentBA current) {
    this.access = access;
    this.current = current;
  }

  /** The one that ends last first. */
  public PaperPageDO page(final UUID carId, final PaperPlaceDO after, final int size) {
    final List<MarkedPaperDO> rest =
        current.mark(access.findAll(carId)).stream()
            .filter(marked -> after == null || marked.paper().place().compareTo(after) < 0)
            .toList();
    final List<MarkedPaperDO> page = rest.subList(0, Math.min(size, rest.size()));
    return new PaperPageDO(page, rest.size() > size ? page.getLast().paper().place() : null);
  }

  /** One that is there. */
  public MarkedPaperDO get(final UUID paperId, final UUID carId) {
    return current.mark(access.findAll(carId)).stream()
        .filter(marked -> marked.paper().id().equals(paperId))
        .findFirst()
        .orElseThrow();
  }
}
