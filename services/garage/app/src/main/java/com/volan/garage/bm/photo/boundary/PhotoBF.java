package com.volan.garage.bm.photo.boundary;

import com.volan.garage.bm.attachment.entity.ContentDO;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.photo.control.PhotoAccessBA;
import com.volan.garage.bm.photo.control.PhotoChangesBA;
import com.volan.garage.bm.photo.control.PhotoFilesBA;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.InputStream;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

/** The only door to the pictures of cars. The door to cars says whose they are. */
@ApplicationScoped
public class PhotoBF {

  private final CarBF cars;
  private final PhotoFilesBA files;
  private final PhotoChangesBA changes;
  private final PhotoAccessBA access;

  public PhotoBF(
      final CarBF cars,
      final PhotoFilesBA files,
      final PhotoChangesBA changes,
      final PhotoAccessBA access) {
    this.cars = cars;
    this.files = files;
    this.changes = changes;
    this.access = access;
  }

  /**
   * In place of the picture the car has. The car is asked before the file is read, so a stranger
   * cannot fill the memory.
   *
   * @return the id of the picture, a new one each time
   */
  public UUID store(final UUID carId, final String ownerId, final InputStream body) {
    cars.get(carId, ownerId);
    return files.store(carId, ownerId, body);
  }

  /**
   * @param whenAnswered gets what has to run once the answer is sent or has failed: until then the
   *     content takes a place in the memory. It is called before the waiting for a place begins
   */
  public ContentDO open(
      final UUID carId, final String ownerId, final Consumer<Runnable> whenAnswered) {
    cars.get(carId, ownerId);
    return files.open(carId, whenAnswered);
  }

  /** Nothing happens when the car has no picture. */
  public void delete(final UUID carId, final String ownerId) {
    changes.delete(carId, ownerId);
  }

  /**
   * One query, which does not read the content.
   *
   * @param carIds cars of the caller; whose they are is not checked here
   * @return the id of the picture by the id of the car, without the cars that have none
   */
  public Map<UUID, UUID> idsOf(final Collection<UUID> carIds) {
    return carIds.isEmpty() ? Map.of() : access.findIds(carIds);
  }
}
