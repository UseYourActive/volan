package com.volan.garage.bm.photo.control;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.photo.entity.PictureDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of a picture, each in one transaction. It begins with {@link CarBF#getForChange},
 * which refuses an archived car and lets changes of the same car wait for each other.
 */
@ApplicationScoped
@Transactional
public class PhotoChangesBA {

  private static final Logger LOG = Logger.getLogger(PhotoChangesBA.class);

  private final CarBF cars;
  private final PhotoAccessBA access;

  public PhotoChangesBA(final CarBF cars, final PhotoAccessBA access) {
    this.cars = cars;
    this.access = access;
  }

  /**
   * @return the new id of the picture, also when it is the same picture again
   */
  public UUID store(final UUID carId, final String ownerId, final PictureDO picture) {
    cars.getForChange(carId, ownerId);
    final UUID photoId = UUID.randomUUID();
    access.save(carId, photoId, picture);
    LOG.infof(
        "Picture %s of car %s was stored: %s, %d bytes",
        photoId, carId, picture.kind(), picture.content().length);
    return photoId;
  }

  public void delete(final UUID carId, final String ownerId) {
    cars.getForChange(carId, ownerId);
    if (access.delete(carId)) {
      LOG.infof("The picture of car %s was deleted", carId);
    }
  }
}
