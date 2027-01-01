package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.photo.boundary.PhotoBF;
import com.volan.garage.generated.contract.garage.v1.CarPhotosApi;
import com.volan.garage.generated.contract.garage.v1.model.CarPhoto;
import io.vertx.ext.web.RoutingContext;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.io.InputStream;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/photo")
@RolesAllowed("member")
public class CarPhotoResource implements CarPhotosApi {

  private final PhotoBF photos;
  private final JsonWebToken token;
  private final RoutingContext context;

  public CarPhotoResource(
      final PhotoBF photos, final JsonWebToken token, final RoutingContext context) {
    this.photos = photos;
    this.token = token;
    this.context = context;
  }

  @Override
  public CarPhoto putCarPhoto(final UUID carId, final InputStream body) {
    return new CarPhoto().photoId(photos.store(carId, token.getSubject(), body));
  }

  @Override
  public InputStream getCarPhoto(final UUID carId) {
    return new FileAnswer(photos.open(carId, token.getSubject(), FileAnswer.whenAnswered(context)));
  }

  @Override
  public void deleteCarPhoto(final UUID carId) {
    photos.delete(carId, token.getSubject());
  }
}
