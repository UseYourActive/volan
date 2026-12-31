package com.volan.garage.bm.paper.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperBE;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PaperCurrentBATest {

  private static final LocalDate END = LocalDate.of(2027, 3, 31);

  private final PaperCurrentBA current = new PaperCurrentBA();

  @Test
  void theOneThatEndsLastIsCurrentAlsoWhenItWasAddedFirst() {
    final PaperBE later = paper(1, PaperKind.INSURANCE, END.plusDays(1));
    final PaperBE earlier = paper(2, PaperKind.INSURANCE, END);

    assertThat(currentOf(later, earlier)).containsExactly(later);
    assertThat(currentOf(earlier, later)).containsExactly(later);
  }

  @Test
  void onTheSameDayTheOneAddedLastIsCurrent() {
    final PaperBE first = paper(9, PaperKind.TAX, END);
    final PaperBE last = paper(10, PaperKind.TAX, END);

    assertThat(currentOf(first, last)).containsExactly(last);
    assertThat(currentOf(last, first)).containsExactly(last);
  }

  @Test
  void eachKindHasItsOwn() {
    final PaperBE insurance = paper(1, PaperKind.INSURANCE, END.plusYears(1));
    final PaperBE inspection = paper(2, PaperKind.INSPECTION, END);
    final PaperBE vignette = paper(3, PaperKind.VIGNETTE, END);
    final PaperBE oldVignette = paper(4, PaperKind.VIGNETTE, END.minusDays(1));

    assertThat(currentOf(insurance, inspection, vignette, oldVignette))
        .containsExactly(insurance, inspection, vignette);
  }

  @Test
  void allStayInTheirOrder() {
    final List<PaperBE> papers =
        List.of(
            paper(1, PaperKind.TAX, END),
            paper(3, PaperKind.TAX, END.plusDays(2)),
            paper(2, PaperKind.TAX, END.plusDays(1)));

    assertThat(current.mark(papers)).extracting(MarkedPaperDO::paper).isEqualTo(papers);
    assertThat(current.mark(List.of())).isEmpty();
  }

  private List<PaperBE> currentOf(final PaperBE... papers) {
    return current.mark(List.of(papers)).stream()
        .filter(MarkedPaperDO::current)
        .map(MarkedPaperDO::paper)
        .toList();
  }

  private static PaperBE paper(final long position, final PaperKind kind, final LocalDate until) {
    return new PaperBE(
        UUID.randomUUID(),
        position,
        new PaperDetailsDO(kind, until.minusYears(1), until, null, null, null, null, null, null));
  }
}
