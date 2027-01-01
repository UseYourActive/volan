package com.volan.garage.bm.attachment.control;

import com.volan.garage.bm.attachment.entity.EntryDO;
import com.volan.garage.bm.expense.boundary.ExpenseBF;
import com.volan.garage.bm.fill.boundary.FillBF;
import com.volan.garage.bm.paper.boundary.PaperBF;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;

/** Asks the part that owns an entry whether it belongs to the car. */
@ApplicationScoped
public class AttachmentEntryBA {

  private final PaperBF papers;
  private final FillBF fills;
  private final ExpenseBF expenses;

  public AttachmentEntryBA(final PaperBF papers, final FillBF fills, final ExpenseBF expenses) {
    this.papers = papers;
    this.fills = fills;
    this.expenses = expenses;
  }

  /**
   * @throws com.volan.commons.error.NotFoundException when the car of this person has no such entry
   */
  public void check(final EntryDO entry, final UUID carId, final String ownerId) {
    switch (entry.kind()) {
      case PAPER -> papers.checkExists(entry.id(), carId, ownerId);
      case FILL -> fills.checkExists(entry.id(), carId, ownerId);
      case EXPENSE -> expenses.checkExists(entry.id(), carId, ownerId);
    }
  }
}
