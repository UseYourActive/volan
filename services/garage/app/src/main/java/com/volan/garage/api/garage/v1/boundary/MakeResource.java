package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.make.boundary.MakeBF;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.ModelDO;
import com.volan.garage.generated.contract.garage.v1.MakesApi;
import com.volan.garage.generated.contract.garage.v1.model.Make;
import com.volan.garage.generated.contract.garage.v1.model.MakeList;
import com.volan.garage.generated.contract.garage.v1.model.Model;
import com.volan.garage.generated.contract.garage.v1.model.ModelList;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/makes")
@RolesAllowed("member")
public class MakeResource implements MakesApi {

  /** The lists change only with a new version of the service. */
  private static final String FOR_AN_HOUR = "private, max-age=3600";

  private final MakeBF makes;
  private final HttpServerResponse response;

  public MakeResource(final MakeBF makes, final HttpServerResponse response) {
    this.makes = makes;
    this.response = response;
  }

  @Override
  public MakeList listMakes() {
    final var all = makes.list().stream().map(MakeResource::toContract).toList();
    response.putHeader(HttpHeaders.CACHE_CONTROL, FOR_AN_HOUR);
    return new MakeList().makes(all);
  }

  @Override
  public ModelList listModels(final String makeKey) {
    // First the list: a refusal must not be kept.
    final var all = makes.listModels(makeKey).stream().map(MakeResource::toContract).toList();
    response.putHeader(HttpHeaders.CACHE_CONTROL, FOR_AN_HOUR);
    return new ModelList().models(all);
  }

  private static Make toContract(final MakeDO make) {
    return new Make().key(make.key()).name(make.name()).searchNames(make.searchNames());
  }

  private static Model toContract(final ModelDO model) {
    return new Model().key(model.key()).name(model.name()).searchNames(model.searchNames());
  }
}
