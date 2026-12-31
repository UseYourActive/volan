package com.volan.garage.bm.paper.entity;

/**
 * What only an inspection has.
 *
 * @param odometerKm null when it is not known
 * @param station null when it is not known; it tells where the owner was, so it never goes into the
 *     log
 */
public record InspectionDO(InspectionResult result, Integer odometerKm, String station) {

  public InspectionDO {
    station = PaperDetailsDO.withoutSpacesAround(station);
  }
}
