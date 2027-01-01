package com.volan.garage.bm.make.control;

import static com.volan.garage.generated.db.tables.TMake.T_MAKE;
import static com.volan.garage.generated.db.tables.TModel.T_MODEL;

import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.ModelDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.jooq.DSLContext;

/** The queries on t_make and t_model. The service only reads them; scripts fill them. */
@ApplicationScoped
public class MakeAccessBA {

  private final DSLContext db;

  public MakeAccessBA(final DSLContext db) {
    this.db = db;
  }

  public List<MakeDO> findMakes() {
    return db.select(T_MAKE.MAKE_KEY, T_MAKE.NAME, T_MAKE.SEARCH_NAMES)
        .from(T_MAKE)
        .fetch(row -> new MakeDO(row.value1(), row.value2(), List.of(row.value3())));
  }

  public boolean exists(final String makeKey) {
    return db.fetchExists(T_MAKE, T_MAKE.MAKE_KEY.eq(makeKey));
  }

  /** The models of each of these makes, by the key of the make. One without models is not there. */
  public Map<String, List<ModelDO>> findModels(final Collection<String> makeKeys) {
    return db.select(T_MODEL.MAKE_KEY, T_MODEL.MODEL_KEY, T_MODEL.NAME, T_MODEL.SEARCH_NAMES)
        .from(T_MODEL)
        .where(T_MODEL.MAKE_KEY.in(makeKeys))
        .fetchGroups(
            row -> row.value1(),
            row -> new ModelDO(row.value2(), row.value3(), List.of(row.value4())));
  }
}
