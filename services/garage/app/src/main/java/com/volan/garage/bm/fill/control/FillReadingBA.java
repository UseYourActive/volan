package com.volan.garage.bm.fill.control;

import com.volan.garage.bm.fill.entity.FillPageDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/** Shows fills with their consumption. It is never stored, so a change shows in the next answer. */
@ApplicationScoped
public class FillReadingBA {

  private final FillAccessBA access;
  private final FillConsumptionBA consumption;

  public FillReadingBA(final FillAccessBA access, final FillConsumptionBA consumption) {
    this.access = access;
    this.consumption = consumption;
  }

  /** Newest first. */
  public FillPageDO page(final UUID carId, final FillPlaceDO after, final int size) {
    final List<MeasuredFillDO> oldestFirst = consumption.measure(access.findAll(carId, after));
    final int start = Math.max(0, oldestFirst.size() - size);
    final List<MeasuredFillDO> page = oldestFirst.subList(start, oldestFirst.size()).reversed();
    return new FillPageDO(page, start > 0 ? page.getLast().fill().place() : null);
  }

  /** One that is there. */
  public MeasuredFillDO get(final UUID fillId, final UUID carId) {
    return consumption.measure(access.findAll(carId, null)).stream()
        .filter(measured -> measured.fill().id().equals(fillId))
        .findFirst()
        .orElseThrow();
  }
}
