package com.volan.garage.bm.make.boundary;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.make.control.MakeAccessBA;
import com.volan.garage.bm.make.control.MakeLookupBA;
import com.volan.garage.bm.make.control.NameComparisonBA;
import com.volan.garage.bm.make.entity.ChoiceDO;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.MakeErrorCode;
import com.volan.garage.bm.make.entity.ModelDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;

/** The only door to the makes and models a car can have. */
@ApplicationScoped
public class MakeBF {

  private final MakeAccessBA makes;
  private final MakeLookupBA lookup;

  public MakeBF(final MakeAccessBA makes, final MakeLookupBA lookup) {
    this.makes = makes;
    this.lookup = lookup;
  }

  public List<MakeDO> list() {
    return makes.findMakes().stream().sorted(byName(MakeDO::name)).toList();
  }

  public List<ModelDO> listModels(final String makeKey) {
    if (!makes.exists(makeKey)) {
      throw new NotFoundException(MakeErrorCode.MAKE_NOT_FOUND, "There is no make with this key");
    }
    return makes.findModels(List.of(makeKey)).getOrDefault(makeKey, List.of()).stream()
        .sorted(byName(ModelDO::name))
        .toList();
  }

  /**
   * @param key decides alone when it is not null
   * @param name the name or a search name, however it is typed
   */
  public Optional<MakeDO> findMake(final String key, final String name) {
    return lookup.findMake(key, name);
  }

  /**
   * @param key decides alone when it is not null
   * @param name the name or a search name, however it is typed
   */
  public Optional<ModelDO> findModel(final String makeKey, final String key, final String name) {
    return lookup.findModel(makeKey, key, name);
  }

  /** What was saved, each with the keys and names the lists have for it now. */
  public List<ChoiceDO> asListed(final List<ChoiceDO> saved) {
    return lookup.asListed(saved);
  }

  /** Not by the database: its order depends on how it was set up, and Škoda belongs to the S. */
  private static <T> Comparator<T> byName(final Function<T, String> name) {
    return Comparator.comparing(entry -> NameComparisonBA.comparable(name.apply(entry)));
  }
}
