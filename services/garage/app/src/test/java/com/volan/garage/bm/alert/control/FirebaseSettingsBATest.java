package com.volan.garage.bm.alert.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FirebaseSettingsBATest {

  private record Given(
      Optional<String> projectId,
      Optional<String> applicationId,
      Optional<String> apiKey,
      Optional<String> senderId)
      implements FirebaseConfig {}

  private static FirebaseSettingsBA with(
      final String project, final String application, final String key, final String sender) {
    return new FirebaseSettingsBA(
        new Given(
            Optional.ofNullable(project),
            Optional.ofNullable(application),
            Optional.ofNullable(key),
            Optional.ofNullable(sender)));
  }

  @Test
  void withoutAnyValueGoogleIsNotSetUp() {
    assertThat(with(null, null, null, null).settings()).isEmpty();
  }

  @Test
  void withAllValuesGoogleIsSetUp() {
    assertThat(with("p", "a", "k", "s").settings())
        .contains(new FirebaseSettingsDO("p", "a", "k", "s"));
  }

  @ParameterizedTest
  @CsvSource({
    ",a,k,s,project-id",
    "p,,k,s,application-id",
    "p,a,,s,api-key",
    "p,a,k,,sender-id",
    "p,,,,application-id"
  })
  void withOnlySomeValuesTheServiceDoesNotStart(
      final String project,
      final String application,
      final String key,
      final String sender,
      final String missing) {
    assertThatThrownBy(() -> with(project, application, key, sender))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("alerts.firebase." + missing + " is missing");
  }
}
