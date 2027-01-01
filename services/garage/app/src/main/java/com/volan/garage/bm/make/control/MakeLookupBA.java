package com.volan.garage.bm.make.control;

import com.volan.garage.bm.make.entity.ChoiceDO;
import com.volan.garage.bm.make.entity.MakeDO;
import com.volan.garage.bm.make.entity.ModelDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** Finds entries of the lists by their key, or by what people type for them. */
@ApplicationScoped
public class MakeLookupBA {

  private final MakeAccessBA access;

  public MakeLookupBA(final MakeAccessBA access) {
    this.access = access;
  }

  /**
   * @param key decides alone when it is not null
   */
  public Optional<MakeDO> findMake(final String key, final String name) {
    return Optional.ofNullable(makes().find(key, name));
  }

  /**
   * @param key decides alone when it is not null
   */
  public Optional<ModelDO> findModel(final String makeKey, final String key, final String name) {
    return Optional.ofNullable(
        models(access.findModels(List.of(makeKey)).getOrDefault(makeKey, List.of()))
            .find(key, name));
  }

  /**
   * Keys and names as the lists have them now; what is not there stays as it was typed, without a
   * key. Two queries, however many there are.
   */
  public List<ChoiceDO> asListed(final List<ChoiceDO> saved) {
    if (saved.stream().allMatch(ChoiceDO::isEmpty)) {
      return saved;
    }
    final Entries<MakeDO> makes = makes();
    final List<MakeDO> found =
        saved.stream().map(choice -> makes.findSaved(choice.make(), choice.makeKey())).toList();
    final Map<String, Entries<ModelDO>> models =
        access
            .findModels(
                found.stream().filter(Objects::nonNull).map(MakeDO::key).distinct().toList())
            .entrySet()
            .stream()
            .collect(Collectors.toMap(Map.Entry::getKey, entry -> models(entry.getValue())));
    return IntStream.range(0, saved.size())
        .mapToObj(i -> asListed(saved.get(i), found.get(i), models))
        .toList();
  }

  private static ChoiceDO asListed(
      final ChoiceDO saved, final MakeDO make, final Map<String, Entries<ModelDO>> models) {
    if (make == null) {
      return new ChoiceDO(null, saved.make(), null, saved.model());
    }
    final Entries<ModelDO> ofMake = models.get(make.key());
    final ModelDO model = ofMake == null ? null : ofMake.findSaved(saved.model(), saved.modelKey());
    return model == null
        ? new ChoiceDO(make.key(), make.name(), null, saved.model())
        : new ChoiceDO(make.key(), make.name(), model.key(), model.name());
  }

  private Entries<MakeDO> makes() {
    return new Entries<>(access.findMakes(), MakeDO::key, MakeDO::name, MakeDO::searchNames);
  }

  private static Entries<ModelDO> models(final List<ModelDO> models) {
    return new Entries<>(models, ModelDO::key, ModelDO::name, ModelDO::searchNames);
  }

  /** One list, brought into order once for many questions. */
  private static final class Entries<T> {

    private final Map<String, T> byKey = new HashMap<>();
    private final Map<String, T> byName = new HashMap<>();

    Entries(
        final List<T> entries,
        final Function<T, String> key,
        final Function<T, String> name,
        final Function<T, List<String>> searchNames) {
      for (final T entry : entries) {
        byKey.put(key.apply(entry), entry);
        byName.put(NameComparisonBA.comparable(name.apply(entry)), entry);
        for (final String other : searchNames.apply(entry)) {
          byName.put(NameComparisonBA.comparable(other), entry);
        }
      }
    }

    /** What somebody asks for: a key that is wrong is not saved by a name that is right. */
    T find(final String key, final String name) {
      return key == null ? named(name) : byKey.get(key);
    }

    /**
     * What a row says. Here the name comes first: the version before the keys writes it and leaves
     * the key as it was. The key finds an entry whose name was corrected, unless another entry has
     * the old name now: so the script that corrects it also changes t_car.
     */
    T findSaved(final String name, final String key) {
      if (name == null) {
        return null;
      }
      final T named = named(name);
      return named == null ? byKey.get(key) : named;
    }

    private T named(final String name) {
      return name == null ? null : byName.get(NameComparisonBA.comparable(name));
    }
  }
}
