package com.volan.garage.bm.alert.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import com.volan.garage.integration.google.boundary.GoogleMessagesESI;
import com.volan.garage.testing.LogLines;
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

  /** The door to Google with a key for this project, or without one. */
  private static GoogleMessagesESI keyFor(final String project) {
    return new GoogleMessagesESI(null, null) {
      @Override
      public Optional<String> projectOfTheKey() {
        return Optional.ofNullable(project);
      }
    };
  }

  private static FirebaseSettingsBA with(
      final String project, final String application, final String key, final String sender) {
    return with(project, application, key, sender, project);
  }

  private static FirebaseSettingsBA with(
      final String project,
      final String application,
      final String key,
      final String sender,
      final String projectOfTheKey) {
    return new FirebaseSettingsBA(
        new Given(
            Optional.ofNullable(project),
            Optional.ofNullable(application),
            Optional.ofNullable(key),
            Optional.ofNullable(sender)),
        keyFor(projectOfTheKey));
  }

  @Test
  void withoutAnyValueGoogleIsNotSetUp() {
    assertThat(with(null, null, null, null).settings()).isEmpty();
  }

  @Test
  void thatGoogleIsNotSetUpIsSaidOnce() {
    try (LogLines log = new LogLines()) {
      with(null, null, null, null).settings();
      assertThat(log.text()).isEqualTo("Google is not set up, so no phone is told about reminders");
    }
  }

  @Test
  void withoutTheKeyOrWithOneOfAnotherProjectTheServiceDoesNotStart() {
    assertThatThrownBy(() -> with("p", "a", "k", "s", null))
        .hasMessageContaining("The key file of Google is missing");
    assertThatThrownBy(() -> with("p", "a", "k", "s", "other"))
        .hasMessageContaining("belongs to another project");
    assertThatThrownBy(() -> with(null, null, null, null, "p"))
        .hasMessageContaining("alerts.firebase.project-id is missing");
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
