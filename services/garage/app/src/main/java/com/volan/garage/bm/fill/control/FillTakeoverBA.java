package com.volan.garage.bm.fill.control;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.fill.entity.FillCheckDO;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.UUID;

/**
 * Takes over many fills at once. Like every change of a fill it begins with {@link
 * CarBF#getForChange}: what was compared is still true when it is written.
 */
@ApplicationScoped
@Transactional
public class FillTakeoverBA {

  private final CarBF cars;
  private final FillAccessBA access;
  private final FillComparisonBA comparison;

  public FillTakeoverBA(
      final CarBF cars, final FillAccessBA access, final FillComparisonBA comparison) {
    this.cars = cars;
    this.access = access;
    this.comparison = comparison;
  }

  /** Saves nothing. */
  public List<FillFindingDO> check(
      final UUID carId, final String ownerId, final List<FillEntryDO> entries) {
    return compare(carId, ownerId, entries).findings();
  }

  /**
   * @return false when an entry is not new; then nothing was saved
   */
  public boolean add(
      final UUID importId,
      final UUID carId,
      final String ownerId,
      final List<FillEntryDO> entries) {
    final FillCheckDO check = compare(carId, ownerId, entries);
    if (!check.isAllNew()) {
      return false;
    }
    access.insertAll(importId, carId, check.accepted());
    return true;
  }

  private FillCheckDO compare(
      final UUID carId, final String ownerId, final List<FillEntryDO> entries) {
    final CarBE car = cars.getForChange(carId, ownerId);
    return comparison.compare(entries, car.details().fuel(), access.findAllByKey(car.id()));
  }
}
