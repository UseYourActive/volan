package com.volan.garage.bm.insurer.boundary;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class InsurerBFTest {

  @Test
  void theNamesAreInTheOrderOfTheAlphabetAndEachIsThereOnce() {
    assertThat(new InsurerBF().list())
        .isSortedAccordingTo(String.CASE_INSENSITIVE_ORDER)
        .doesNotHaveDuplicates();
  }
}
