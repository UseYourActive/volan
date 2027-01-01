package com.volan.garage.bm.parking.control;

import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/**
 * The cities with their zones, from a file of the service. Made at the start: when the file cannot
 * be read, the service does not start.
 */
@Startup
@ApplicationScoped
public class ParkingCitiesBA {

  private static final String FILE = "/parking/cities.json";

  private final List<ParkingCityDO> cities;
  private final int checkAgainAfterDays;

  public ParkingCitiesBA(final ParkingFileBA reader, final ParkingConfig config) {
    try (InputStream file = ParkingCitiesBA.class.getResourceAsStream(FILE)) {
      cities = reader.read(file).stream().sorted(Comparator.comparing(ParkingCityDO::key)).toList();
    } catch (final IOException e) {
      throw new UncheckedIOException(FILE + " cannot be read", e);
    }
    checkAgainAfterDays = config.checkAgainAfterDays();
  }

  /** Sorted by key. */
  public List<ParkingCityDO> list() {
    return cities;
  }

  /** The day, not whether it has come: an answer that is kept stays right. */
  public LocalDate checkAgainFrom(final ParkingZoneDO zone) {
    return zone.checkedOn().plusDays(checkAgainAfterDays);
  }
}
