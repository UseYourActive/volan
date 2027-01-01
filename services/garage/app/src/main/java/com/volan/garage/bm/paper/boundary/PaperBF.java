package com.volan.garage.bm.paper.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.paper.control.PaperAccessBA;
import com.volan.garage.bm.paper.control.PaperChangesBA;
import com.volan.garage.bm.paper.control.PaperDeadlinesBA;
import com.volan.garage.bm.paper.control.PaperReadingBA;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlinesDO;
import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperCostDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperPageDO;
import com.volan.garage.bm.paper.entity.PaperPartsDO;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.PaperRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The only door to papers. The door to cars says who may read or change them. */
@ApplicationScoped
public class PaperBF {

  private final CarBF cars;
  private final PaperChangesBA changes;
  private final PaperReadingBA reading;
  private final PaperAccessBA access;
  private final PaperDeadlinesBA deadlines;

  public PaperBF(
      final CarBF cars,
      final PaperChangesBA changes,
      final PaperReadingBA reading,
      final PaperAccessBA access,
      final PaperDeadlinesBA deadlines) {
    this.cars = cars;
    this.changes = changes;
    this.reading = reading;
    this.access = access;
    this.deadlines = deadlines;
  }

  public PaperPageDO list(
      final UUID carId, final String personId, final PaperPlaceDO after, final int size) {
    return reading.page(cars.getToRead(carId, personId).car().id(), after, size);
  }

  /**
   * What the papers of a car cost from one day to another, both included, added up by the database.
   * A paper counts with its full price on the day it begins, and an inspection that was done with
   * its kilometres on the same day.
   */
  public List<PaperCostDO> costs(
      final UUID carId, final String personId, final LocalDate from, final LocalDate to) {
    return access.sumUp(cars.getToRead(carId, personId).car().id(), from, to);
  }

  /** What ends next over all cars in use of a person, and what these have no paper of. */
  public DeadlinesDO deadlines(final String ownerId) {
    final List<CarBE> inUse = cars.listInUse(ownerId);
    return deadlines.of(inUse, findPapers(inUse));
  }

  /**
   * For features that need the deadlines and not what is missing.
   *
   * @param inUse cars that are in use; who may see them, the caller has to know
   * @return every deadline of their papers, however many there are, the soonest first
   */
  public List<DeadlineDO> deadlinesOf(final List<CarBE> inUse) {
    return deadlines.soonestFirst(inUse, findPapers(inUse));
  }

  private List<PaperPartsDO> findPapers(final List<CarBE> inUse) {
    return access.findWithDeadlines(inUse.stream().map(CarBE::id).toList());
  }

  public MarkedPaperDO add(final PaperRequestDO request) {
    return changes.add(request);
  }

  public MarkedPaperDO change(
      final UUID paperId, final UUID carId, final String ownerId, final PaperDetailsDO details) {
    return changes.change(paperId, carId, ownerId, details);
  }

  public MarkedPaperDO changePayment(
      final UUID paperId,
      final UUID carId,
      final String ownerId,
      final LocalDate dueOn,
      final boolean paid) {
    return changes.changePayment(paperId, carId, ownerId, dueOn, paid);
  }

  public void delete(final UUID paperId, final UUID carId, final String ownerId) {
    changes.delete(paperId, carId, ownerId);
  }

  /**
   * For features that keep something of a paper.
   *
   * @throws com.volan.commons.error.NotFoundException when the car of this person has no such paper
   */
  public void checkExists(final UUID paperId, final UUID carId, final String ownerId) {
    if (access.find(paperId, cars.get(carId, ownerId).id()).isEmpty()) {
      throw PaperChangesBA.notFound(paperId);
    }
  }
}
