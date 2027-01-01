package com.volan.garage.bm.takeover.control;

import com.volan.commons.error.ConflictException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.fill.boundary.FillBF;
import com.volan.garage.bm.takeover.entity.CountedImportDO;
import com.volan.garage.bm.takeover.entity.ImportBE;
import com.volan.garage.bm.takeover.entity.ImportErrorCode;
import com.volan.garage.bm.takeover.entity.ImportKind;
import com.volan.garage.bm.takeover.entity.ImportRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Saves an import and its entries in one transaction, all or none. It begins with {@link
 * CarBF#getForChange}, which lets changes of the same car wait for each other: so a look for the
 * key is enough.
 */
@ApplicationScoped
@Transactional
public class ImportChangesBA {

  private static final Logger LOG = Logger.getLogger(ImportChangesBA.class);

  private final CarBF cars;
  private final FillBF fills;
  private final ImportAccessBA access;
  private final Clock clock;

  public ImportChangesBA(
      final CarBF cars, final FillBF fills, final ImportAccessBA access, final Clock clock) {
    this.cars = cars;
    this.fills = fills;
    this.access = access;
    this.clock = clock;
  }

  /** A repeated click gets the first import. */
  public CountedImportDO add(final ImportRequestDO request) {
    final UUID carId = cars.getForChange(request.carId(), request.ownerId()).id();
    final String contentHash = request.contentHash();
    final Optional<ImportBE> earlier = access.findByKey(carId, request.idempotencyKey());
    if (earlier.isPresent()) {
      return repeated(contentHash, earlier.get());
    }
    // As exact as the database, so the first answer and later ones are the same.
    final var now = clock.instant().truncatedTo(ChronoUnit.MICROS);
    final ImportBE done = new ImportBE(UUID.randomUUID(), ImportKind.FILLS, contentHash, now);
    access.insert(done, carId, request.idempotencyKey());
    if (!fills.takeOver(done.id(), carId, request.ownerId(), request.fills())) {
      // It also takes back the row of the import.
      throw new ConflictException(
          ImportErrorCode.IMPORT_CHECK_OUTDATED, "Not every entry is new. Check them again");
    }
    LOG.infof("Import %s of car %s took over %d fills", done.id(), carId, request.fills().size());
    return counted(done);
  }

  private CountedImportDO repeated(final String contentHash, final ImportBE earlier) {
    if (!contentHash.equals(earlier.contentHash())) {
      throw new ConflictException(
          ImportErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to an import of other entries");
    }
    return counted(earlier);
  }

  private CountedImportDO counted(final ImportBE done) {
    return new CountedImportDO(done, fills.countOfImport(done.id()));
  }
}
