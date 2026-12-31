package com.volan.garage.bm.paper.control;

import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperBE;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.BinaryOperator;

/**
 * Which paper counts: of each kind the one that ends last, on the same day the one added last. The
 * others are history.
 */
@ApplicationScoped
public class PaperCurrentBA {

  private static final BinaryOperator<PaperPlaceDO> LATER =
      BinaryOperator.maxBy(Comparator.naturalOrder());

  /**
   * @param papers all of one car, in any order
   * @return the same papers in the same order
   */
  public List<MarkedPaperDO> mark(final List<PaperBE> papers) {
    final Map<PaperKind, PaperPlaceDO> last = new EnumMap<>(PaperKind.class);
    for (final PaperBE paper : papers) {
      last.merge(paper.details().kind(), paper.place(), LATER);
    }
    return papers.stream()
        .map(
            paper ->
                new MarkedPaperDO(paper, paper.place().equals(last.get(paper.details().kind()))))
        .toList();
  }
}
