package com.volan.garage.bm.photo.control;

import static com.volan.garage.generated.db.tables.TCarPhoto.T_CAR_PHOTO;

import com.volan.garage.bm.attachment.entity.FileKind;
import com.volan.garage.bm.photo.entity.PictureDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;

/**
 * The queries on t_car_photo. Whose the car is, was checked before. Only {@link #find} reads the
 * content.
 */
@ApplicationScoped
public class PhotoAccessBA {

  private final DSLContext db;

  public PhotoAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** In place of the picture the car has. */
  public void save(final UUID carId, final UUID photoId, final PictureDO picture) {
    db.insertInto(T_CAR_PHOTO)
        .set(T_CAR_PHOTO.CAR_ID, carId)
        .set(T_CAR_PHOTO.PHOTO_ID, photoId)
        .set(T_CAR_PHOTO.KIND, picture.kind().name())
        .set(T_CAR_PHOTO.CONTENT, picture.content())
        .onConflict(T_CAR_PHOTO.CAR_ID)
        .doUpdate()
        .setAllToExcluded()
        .execute();
  }

  public Optional<PictureDO> find(final UUID carId) {
    return db.select(T_CAR_PHOTO.KIND, T_CAR_PHOTO.CONTENT)
        .from(T_CAR_PHOTO)
        .where(T_CAR_PHOTO.CAR_ID.eq(carId))
        .fetchOptional(
            row ->
                new PictureDO(
                    FileKind.valueOf(row.get(T_CAR_PHOTO.KIND)), row.get(T_CAR_PHOTO.CONTENT)));
  }

  /**
   * @return the id of the picture by the id of the car, without the cars that have none
   */
  public Map<UUID, UUID> findIds(final Collection<UUID> carIds) {
    return db.select(T_CAR_PHOTO.CAR_ID, T_CAR_PHOTO.PHOTO_ID)
        .from(T_CAR_PHOTO)
        .where(T_CAR_PHOTO.CAR_ID.in(carIds))
        .fetchMap(T_CAR_PHOTO.CAR_ID, T_CAR_PHOTO.PHOTO_ID);
  }

  /**
   * @return false when the car had no picture
   */
  public boolean delete(final UUID carId) {
    return db.deleteFrom(T_CAR_PHOTO).where(T_CAR_PHOTO.CAR_ID.eq(carId)).execute() == 1;
  }
}
