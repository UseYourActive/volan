package com.volan.garage.bm.car.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarErrorCode;
import com.volan.garage.bm.make.boundary.MakeBF;
import com.volan.garage.bm.make.entity.ChoiceDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;

/**
 * Make and model come from the lists. What owners typed before there were lists stays until they
 * replace it.
 */
@ApplicationScoped
public class CarMakeBA {

  private final MakeBF makes;

  public CarMakeBA(final MakeBF makes) {
    this.makes = makes;
  }

  /** As the owner sees it. Nothing is written, so an entry that comes later is found too. */
  public CarBE listed(final CarBE saved) {
    return listed(List.of(saved)).getFirst();
  }

  public List<CarBE> listed(final List<CarBE> saved) {
    final List<ChoiceDO> choices =
        makes.asListed(saved.stream().map(car -> car.details().choice()).toList());
    return IntStream.range(0, saved.size())
        .mapToObj(i -> saved.get(i).with(saved.get(i).details().with(choices.get(i))))
        .toList();
  }

  /**
   * @param now what the car says, as {@link #listed(CarBE)} answers it; null for a new car
   * @return the same details with keys and names of the lists
   */
  public CarDetailsDO accepted(final CarDetailsDO asked, final CarDetailsDO now) {
    final ChoiceDO before = now == null ? new ChoiceDO(null, null, null, null) : now.choice();
    final ChoiceDO make = acceptedMake(asked.choice(), before);
    return asked.with(acceptedModel(asked.choice(), make, before));
  }

  private ChoiceDO acceptedMake(final ChoiceDO asked, final ChoiceDO before) {
    if (asked.makeKey() == null && asked.make() == null) {
      return new ChoiceDO(null, null, null, null);
    }
    final var found = makes.findMake(asked.makeKey(), asked.make());
    if (found.isPresent()) {
      return new ChoiceDO(found.get().key(), found.get().name(), null, null);
    }
    if (asked.makeKey() == null && isOldText(asked.make(), before.makeKey(), before.make())) {
      return new ChoiceDO(null, asked.make(), null, null);
    }
    throw new BusinessException(CarErrorCode.MAKE_NOT_IN_LIST, "This make is not in the list");
  }

  /**
   * @param make the one that was accepted, still without a model
   */
  private ChoiceDO acceptedModel(final ChoiceDO asked, final ChoiceDO make, final ChoiceDO before) {
    if (asked.modelKey() == null && asked.model() == null) {
      return make;
    }
    if (make.makeKey() != null) {
      final var found = makes.findModel(make.makeKey(), asked.modelKey(), asked.model());
      if (found.isPresent()) {
        return new ChoiceDO(make.makeKey(), make.make(), found.get().key(), found.get().name());
      }
    }
    final boolean sameMake =
        Objects.equals(make.makeKey(), before.makeKey())
            && Objects.equals(make.make(), before.make());
    if (sameMake
        && asked.modelKey() == null
        && isOldText(asked.model(), before.modelKey(), before.model())) {
      return new ChoiceDO(make.makeKey(), make.make(), null, asked.model());
    }
    throw new BusinessException(
        CarErrorCode.MODEL_NOT_OF_MAKE, "This model is not one of the make, or there is no make");
  }

  /** Letter by letter: another text is a new one, and new ones come from the lists. */
  private static boolean isOldText(
      final String asked, final String keyBefore, final String textBefore) {
    return keyBefore == null && asked.equals(textBefore);
  }
}
