package com.volan.garage.bm.fill.entity;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What is said about all entries of an import.
 *
 * @param findings one for each entry, in the order they were sent
 * @param accepted the new fills by the key each of them gets, oldest first
 */
public record FillCheckDO(List<FillFindingDO> findings, Map<String, FillDetailsDO> accepted) {

  public FillCheckDO {
    findings = List.copyOf(findings);
    // Not Map.copyOf: it forgets the order.
    accepted = Collections.unmodifiableMap(new LinkedHashMap<>(accepted));
  }

  public boolean isAllNew() {
    return findings.stream().allMatch(finding -> finding.state() == EntryState.NEW);
  }
}
