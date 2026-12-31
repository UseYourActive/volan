package com.volan.garage;

import com.volan.commons.test.ArchitectureRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

  @Test
  void theStructureIsKept() {
    ArchitectureRules.check("com.volan.garage");
  }
}
