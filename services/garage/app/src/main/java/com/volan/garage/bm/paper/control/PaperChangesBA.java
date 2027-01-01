package com.volan.garage.bm.paper.control;

import com.volan.commons.error.BusinessException;
import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperBE;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperErrorCode;
import com.volan.garage.bm.paper.entity.PaperRequestDO;
import com.volan.garage.bm.paper.entity.PaymentDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of a paper, each in one transaction. It begins with {@link
 * CarBF#getForChangeByOwner}, which lets changes of the same car wait for each other: so a look for
 * the key is enough. The log gets numbers only, never what the owner wrote.
 */
@ApplicationScoped
@Transactional
public class PaperChangesBA {

  private static final Logger LOG = Logger.getLogger(PaperChangesBA.class);

  private final CarBF cars;
  private final PaperAccessBA access;
  private final PaperReadingBA reading;
  private final PaperKindBA kinds;
  private final PaperDaysBA days;
  private final PaperPaymentsBA payments;

  public PaperChangesBA(
      final CarBF cars,
      final PaperAccessBA access,
      final PaperReadingBA reading,
      final PaperKindBA kinds,
      final PaperDaysBA days,
      final PaperPaymentsBA payments) {
    this.cars = cars;
    this.access = access;
    this.reading = reading;
    this.kinds = kinds;
    this.days = days;
    this.payments = payments;
  }

  /** A repeated click gets the first paper. */
  public MarkedPaperDO add(final PaperRequestDO request) {
    final UUID carId = cars.getForChangeByOwner(request.carId(), request.ownerId()).id();
    check(request.details());
    final Optional<PaperBE> earlier = access.findByKey(carId, request.idempotencyKey());
    if (earlier.isPresent()) {
      return repeated(request, earlier.get());
    }
    final UUID paperId = UUID.randomUUID();
    access.insert(paperId, carId, request.idempotencyKey(), request.details());
    LOG.infof("Paper %s of car %s was added", paperId, carId);
    return reading.get(paperId, carId);
  }

  private MarkedPaperDO repeated(final PaperRequestDO request, final PaperBE earlier) {
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          PaperErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to a paper with other details");
    }
    return reading.get(earlier.id(), request.carId());
  }

  public MarkedPaperDO change(
      final UUID paperId, final UUID carId, final String ownerId, final PaperDetailsDO wanted) {
    cars.getForChangeByOwner(carId, ownerId);
    check(wanted);
    final PaperBE paper = access.find(paperId, carId).orElseThrow(() -> notFound(paperId));
    if (paper.details().kind() != wanted.kind()) {
      throw new BusinessException(
          PaperErrorCode.PAPER_KIND_IS_FIXED, "The kind of a paper cannot be changed");
    }
    access.update(paperId, carId, wanted);
    LOG.infof("Paper %s of car %s was changed", paperId, carId);
    return reading.get(paperId, carId);
  }

  /** Writes nothing when the part is already as wanted. */
  public MarkedPaperDO changePayment(
      final UUID paperId,
      final UUID carId,
      final String ownerId,
      final LocalDate dueOn,
      final boolean paid) {
    cars.getForChangeByOwner(carId, ownerId);
    final PaperBE paper = access.find(paperId, carId).orElseThrow(() -> notFound(paperId));
    final PaymentDO payment =
        paper.details().payments().stream()
            .filter(part -> part.dueOn().equals(dueOn))
            .findFirst()
            .orElseThrow(
                () ->
                    new NotFoundException(
                        PaperErrorCode.PAYMENT_NOT_FOUND, "No part is due on " + dueOn));
    if (payment.paid() != paid) {
      access.updatePayment(paperId, dueOn, paid);
      LOG.infof("A part of paper %s of car %s was changed", paperId, carId);
    }
    return reading.get(paperId, carId);
  }

  public void delete(final UUID paperId, final UUID carId, final String ownerId) {
    cars.getForChangeByOwner(carId, ownerId);
    if (!access.delete(paperId, carId)) {
      throw notFound(paperId);
    }
    LOG.infof("Paper %s of car %s was deleted", paperId, carId);
  }

  private void check(final PaperDetailsDO details) {
    kinds.check(details);
    days.check(details);
    payments.check(details);
  }

  /** The same for a paper of another car: that it exists is not said. */
  public static NotFoundException notFound(final UUID paperId) {
    return new NotFoundException(PaperErrorCode.PAPER_NOT_FOUND, "There is no paper " + paperId);
  }
}
