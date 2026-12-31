package com.volan.garage.bm.paper.entity;

import java.util.List;

/**
 * What ends next, over all cars of a person.
 *
 * @param papers the one that ends soonest first
 * @param cars every car in use, also one that misses nothing
 */
public record DeadlinesDO(List<DeadlineDO> papers, List<MissingPapersDO> cars) {

  public DeadlinesDO {
    papers = List.copyOf(papers);
    cars = List.copyOf(cars);
  }
}
