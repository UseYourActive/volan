package com.volan.garage.bm.paper.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record PaperPageDO(List<MarkedPaperDO> papers, PaperPlaceDO nextAfter) {

  public PaperPageDO {
    papers = List.copyOf(papers);
  }
}
