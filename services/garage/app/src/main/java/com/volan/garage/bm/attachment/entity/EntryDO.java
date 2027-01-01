package com.volan.garage.bm.attachment.entity;

import com.volan.commons.error.InvalidFieldException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** The one paper, fill or expense that an attachment belongs to. */
public record EntryDO(EntryKind kind, UUID id) {

  /**
   * @return null when none of them is named
   */
  public static EntryDO atMostOne(final UUID paperId, final UUID fillId, final UUID expenseId) {
    final List<EntryDO> named = new ArrayList<>();
    add(named, EntryKind.PAPER, paperId);
    add(named, EntryKind.FILL, fillId);
    add(named, EntryKind.EXPENSE, expenseId);
    if (named.size() > 1) {
      throw wrong("only one of paperId, fillId and expenseId is allowed");
    }
    return named.isEmpty() ? null : named.getFirst();
  }

  public static EntryDO exactlyOne(final UUID paperId, final UUID fillId, final UUID expenseId) {
    final EntryDO entry = atMostOne(paperId, fillId, expenseId);
    if (entry == null) {
      throw wrong("one of paperId, fillId and expenseId is needed");
    }
    return entry;
  }

  private static void add(final List<EntryDO> named, final EntryKind kind, final UUID id) {
    if (id != null) {
      named.add(new EntryDO(kind, id));
    }
  }

  private static InvalidFieldException wrong(final String message) {
    return new InvalidFieldException("paperId", message);
  }

  /** Its id when it is of this kind, otherwise null. */
  public UUID idOf(final EntryKind wanted) {
    return kind == wanted ? id : null;
  }
}
