package com.volan.garage.bm.fill.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record FillPageDO(List<MeasuredFillDO> fills, FillPlaceDO nextAfter) {

  public FillPageDO {
    fills = List.copyOf(fills);
  }
}
