package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.web.Status;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import com.volan.garage.bm.fill.entity.FillReadingDO;
import com.volan.garage.bm.takeover.boundary.TakeoverBF;
import com.volan.garage.bm.takeover.entity.CountedImportDO;
import com.volan.garage.bm.takeover.entity.ImportRequestDO;
import com.volan.garage.generated.contract.garage.v1.ImportsApi;
import com.volan.garage.generated.contract.garage.v1.model.ImportCheck;
import com.volan.garage.generated.contract.garage.v1.model.ImportContradiction;
import com.volan.garage.generated.contract.garage.v1.model.ImportFill;
import com.volan.garage.generated.contract.garage.v1.model.ImportKind;
import com.volan.garage.generated.contract.garage.v1.model.ImportRefusal;
import com.volan.garage.generated.contract.garage.v1.model.ImportRequest;
import com.volan.garage.generated.contract.garage.v1.model.ImportResult;
import com.volan.garage.generated.contract.garage.v1.model.ImportState;
import com.volan.garage.generated.contract.garage.v1.model.ModelImport;
import jakarta.annotation.security.RolesAllowed;
import jakarta.validation.Validator;
import jakarta.ws.rs.Path;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("")
@RolesAllowed("member")
public class ImportResource implements ImportsApi {

  private final TakeoverBF takeovers;
  private final JsonWebToken token;
  private final Validator validator;

  public ImportResource(
      final TakeoverBF takeovers, final JsonWebToken token, final Validator validator) {
    this.takeovers = takeovers;
    this.token = token;
    this.validator = validator;
  }

  @Override
  public ImportCheck checkImport(final UUID carId, final ImportRequest request) {
    final var findings = takeovers.check(carId, token.getSubject(), toEntries(request));
    return new ImportCheck().fills(findings.stream().map(ImportResource::toContract).toList());
  }

  @Override
  @Status(201)
  public ModelImport addImport(
      final UUID carId, final String idempotencyKey, final ImportRequest request) {
    return toContract(
        takeovers.add(
            new ImportRequestDO(carId, token.getSubject(), idempotencyKey, toEntries(request))));
  }

  /** The generated checks let null pass, for the list and for each of its entries. */
  private List<FillEntryDO> toEntries(final ImportRequest request) {
    final List<ImportFill> fills = request.getFills();
    if (fills == null || fills.stream().anyMatch(Objects::isNull)) {
      throw new InvalidFieldException("fills", "must have entries");
    }
    return fills.stream().map(fill -> ImportEntries.toEntry(fill, validator)).toList();
  }

  private static ImportResult toContract(final FillFindingDO finding) {
    final var refusal = finding.refusal();
    return new ImportResult()
        .state(ImportState.fromValue(finding.state().name()))
        .code(refusal == null ? null : ImportRefusal.fromValue(refusal.name()))
        .field(finding.invalidField())
        .contradicts(toContract(finding.contradicts()))
        .equalNumber(finding.equalNumber());
  }

  private static ImportContradiction toContract(final FillReadingDO other) {
    return other == null
        ? null
        : new ImportContradiction().filledOn(other.filledOn()).odometerKm(other.odometerKm());
  }

  private static ModelImport toContract(final CountedImportDO counted) {
    final var done = counted.done();
    return new ModelImport()
        .importId(done.id())
        .importedAt(done.importedAt().atOffset(ZoneOffset.UTC))
        .kind(ImportKind.fromValue(done.kind().name()))
        .entries(counted.entries());
  }
}
