package com.volan.garage.bm.make.boundary;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.make.control.MakeAccessBA;
import com.volan.garage.bm.make.control.NameComparisonBA;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.MakeErrorCode;
import com.volan.garage.bm.make.entity.ModelDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;

/** The only door to the makes and models a car can have. */
@ApplicationScoped
public class MakeBF {

  private final MakeAccessBA makes;

  public MakeBF(final MakeAccessBA makes) {
    this.makes = makes;
  }

  public List<MakeDO> list() {
    return makes.findMakes().stream().sorted(byName(MakeDO::name)).toList();
  }

  public List<ModelDO> listModels(final String makeKey) {
    if (!makes.exists(makeKey)) {
      throw new NotFoundException(MakeErrorCode.MAKE_NOT_FOUND, "There is no make with this key");
    }
    return makes.findModels(makeKey).stream().sorted(byName(ModelDO::name)).toList();
  }

  /** Not by the database: its order depends on how it was set up, and Škoda belongs to the S. */
  private static <T> Comparator<T> byName(final Function<T, String> name) {
    return Comparator.comparing(entry -> NameComparisonBA.comparable(name.apply(entry)));
  }
}
