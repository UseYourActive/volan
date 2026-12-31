package com.volan.garage.bm.phone.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PhoneBETest {

  @Test
  void aPhoneAsTextDoesNotTellItsAddress() {
    final UUID id = UUID.randomUUID();
    final PhoneBE phone = new PhoneBE(id, "anna", "made-up-address", Instant.EPOCH);

    assertThat(phone.toString()).contains(id.toString()).doesNotContain("made-up-address");
  }
}
