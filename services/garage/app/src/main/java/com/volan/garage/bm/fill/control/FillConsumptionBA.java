package com.volan.garage.bm.fill.control;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillBE;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * How much a car uses for 100 km. Only a full tank says how much is in it, so it is measured from
 * one full fill to the next of the same fuel.
 */
@ApplicationScoped
public class FillConsumptionBA {

  private static final int DISTANCE_KM = 100;

  /**
   * @param oldestFirst the fills of one car from its first one on
   * @return the same fills in the same order
   */
  public List<MeasuredFillDO> measure(final List<FillBE> oldestFirst) {
    final Map<Fuel, Stretch> stretches = new EnumMap<>(Fuel.class);
    final List<MeasuredFillDO> measured = new ArrayList<>(oldestFirst.size());
    for (final FillBE fill : oldestFirst) {
      final FillDetailsDO details = fill.details();
      final Stretch stretch = stretches.getOrDefault(details.fuel(), Stretch.UNKNOWN).with(details);
      measured.add(
          new MeasuredFillDO(fill, details.full() ? stretch.per100Km(details.odometerKm()) : null));
      stretches.put(details.fuel(), details.full() ? Stretch.from(details.odometerKm()) : stretch);
    }
    return measured;
  }

  /**
   * What was filled since the last full tank.
   *
   * @param complete false before the first full tank, and when a fill since then was not noted
   */
  private record Stretch(boolean complete, int startKm, long amountMilli) {

    static final Stretch UNKNOWN = new Stretch(false, 0, 0);

    static Stretch from(final int odometerKm) {
      return new Stretch(true, odometerKm, 0);
    }

    Stretch with(final FillDetailsDO fill) {
      return new Stretch(
          complete && !fill.missedBefore(), startKm, amountMilli + fill.amountMilli());
    }

    /** Rounded to the nearest, a half upwards. */
    Long per100Km(final int endKm) {
      final long km = (long) endKm - startKm;
      return complete && km > 0 ? (amountMilli * DISTANCE_KM + km / 2) / km : null;
    }
  }
}
