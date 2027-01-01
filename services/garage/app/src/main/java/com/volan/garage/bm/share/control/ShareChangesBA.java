package com.volan.garage.bm.share.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.share.entity.NewShareDO;
import com.volan.garage.bm.share.entity.ShareBE;
import com.volan.garage.bm.share.entity.ShareDetailsDO;
import com.volan.garage.bm.share.entity.ShareErrorCode;
import com.volan.garage.bm.share.entity.ShareRequestDO;
import com.volan.garage.utils.Sha256;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of a sharing, each in one transaction that locks the row of the car before it
 * decides: so a look is enough, and nothing happens halfway. Neither the code nor the typed name
 * gets into a log.
 */
@ApplicationScoped
@Transactional
public class ShareChangesBA {

  static final int MOST_SHARES = 10;

  private static final Logger LOG = Logger.getLogger(ShareChangesBA.class);
  private static final Duration CODE_WORKS_FOR = Duration.ofDays(7);
  private static final int CODE_BYTES = 32;

  private final CarBF cars;
  private final ShareAccessBA access;
  private final Clock clock;
  private final SecureRandom random = new SecureRandom();

  public ShareChangesBA(final CarBF cars, final ShareAccessBA access, final Clock clock) {
    this.cars = cars;
    this.access = access;
    this.clock = clock;
  }

  public NewShareDO add(final ShareRequestDO request) {
    final UUID carId = cars.getForChange(request.carId(), request.ownerId()).id();
    if (access.knowsKey(carId, request.idempotencyKey())) {
      throw new ConflictException(
          ShareErrorCode.IDEMPOTENCY_KEY_REUSED,
          "A code was made with this key, and it is not known any more");
    }
    final Instant now = now();
    access.deleteRunOut(carId, now);
    if (access.countOpen(carId, now) >= MOST_SHARES) {
      throw new ConflictException(
          ShareErrorCode.TOO_MANY_SHARES, "A car is shared at most " + MOST_SHARES + " times");
    }
    final String code = newCode();
    final ShareBE share =
        new ShareBE(UUID.randomUUID(), carId, request.details(), now.plus(CODE_WORKS_FOR), null);
    access.insert(share, request.idempotencyKey(), Sha256.of(code));
    LOG.infof("Share %s of car %s waits for somebody", share.id(), carId);
    return new NewShareDO(share, code);
  }

  public ShareBE change(
      final UUID carId, final String ownerId, final UUID shareId, final ShareDetailsDO details) {
    cars.getForChange(carId, ownerId);
    return access
        .change(shareId, carId, details, now())
        .orElseThrow(
            () ->
                new NotFoundException(
                    ShareErrorCode.SHARE_NOT_FOUND, "There is no share " + shareId));
  }

  /** Also for an archived car. When there is nothing to end, nothing happens. */
  public void end(final UUID carId, final String ownerId, final UUID shareId) {
    cars.getAndLock(carId, ownerId);
    if (access.deleteUnused(shareId, carId)) {
      LOG.infof("Share %s of car %s was taken back", shareId, carId);
    } else if (access.end(shareId, carId, now())) {
      LOG.infof("Share %s of car %s was ended by its owner", shareId, carId);
    }
  }

  /**
   * @return the id of the car
   */
  public UUID takeOver(final String code, final String personId) {
    final String codeHash = Sha256.of(code);
    final UUID carId =
        access.findWaiting(codeHash, now()).orElseThrow(ShareChangesBA::noSuchCode).carId();
    final String ownerId = cars.lockForSharing(carId).ownerId();
    // Somebody else can have used the code, or the owner taken it back, before the car was locked
    final Instant now = now();
    final ShareBE share = access.findWaiting(codeHash, now).orElseThrow(ShareChangesBA::noSuchCode);
    if (personId.equals(ownerId)) {
      throw new ConflictException(ShareErrorCode.CAR_IS_YOURS, "The caller owns this car");
    }
    if (access.hasCar(carId, personId)) {
      throw new ConflictException(
          ShareErrorCode.ALREADY_SHARED, "This car is shared with the caller already");
    }
    access.takeOver(share.id(), personId, now);
    LOG.infof("Share %s of car %s was taken over", share.id(), carId);
    return carId;
  }

  /** The person leaves the car themselves, also an archived one. */
  public void leave(final UUID carId, final String personId) {
    // Asked before the lock too, so nobody can hold the car of a stranger
    if (!access.hasCar(carId, personId)) {
      throw CarBF.notFound(carId);
    }
    cars.lockForSharing(carId);
    if (!access.endFor(carId, personId, now())) {
      throw CarBF.notFound(carId);
    }
    LOG.infof("Somebody left the shared car %s", carId);
  }

  /** 43 letters, digits, hyphens and underscores, so it fits into a link as it is. */
  private String newCode() {
    final byte[] bytes = new byte[CODE_BYTES];
    random.nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  /** As exact as the database, so the first answer and later ones are the same. */
  private Instant now() {
    return clock.instant().truncatedTo(ChronoUnit.MICROS);
  }

  /** The same for a code that is unknown, used, taken back or too old: which, is not said. */
  private static NotFoundException noSuchCode() {
    return new NotFoundException(ShareErrorCode.SHARE_CODE_NOT_FOUND, "This code does not work");
  }
}
