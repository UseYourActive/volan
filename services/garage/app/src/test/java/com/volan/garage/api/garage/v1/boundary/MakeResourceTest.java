package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.ScriptSettings;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.jooq.DSLContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class MakeResourceTest {

  private static final String MAKES = "/garage/v1/makes";
  private static final String MODELS = MAKES + "/audi/models";
  private static final String FOR_AN_HOUR = "private, max-age=3600";

  @Inject DataSource dataSource;
  @Inject DSLContext db;

  @Test
  void aMemberGetsAllMakes() {
    member("anna")
        .get(MAKES)
        .then()
        .statusCode(200)
        .header("Cache-Control", FOR_AN_HOUR)
        .body(
            "makes",
            hasItem(Map.of("key", "volvo", "name", "Volvo", "searchNames", List.of("Волво"))));
  }

  @Test
  void aMemberGetsTheModelsOfOneMake() {
    member("anna")
        .get(MODELS)
        .then()
        .statusCode(200)
        .header("Cache-Control", FOR_AN_HOUR)
        .body("models", hasItem(Map.of("key", "a3", "name", "A3", "searchNames", List.of())))
        .body("models.name", not(hasItem("Golf")));
  }

  @ParameterizedTest
  @ValueSource(strings = {"no-such-make", "Audi", "%D0%90%D1%83%D0%B4%D0%B8"})
  void aMakeThatDoesNotExistHasNoModelsAndTheRefusalIsNotKept(final String makeKey) {
    final var answer =
        member("anna")
            .urlEncodingEnabled(false)
            .get(MAKES + "/" + makeKey + "/models")
            .then()
            .statusCode(404)
            .contentType("application/problem+json")
            .body("code", is("MAKE_NOT_FOUND"))
            .extract();

    assertThat(answer.header("Cache-Control")).isNotEqualTo(FOR_AN_HOUR);
  }

  @ParameterizedTest
  @ValueSource(strings = {MAKES, MODELS})
  void bothPathsAreClosedWithoutAToken(final String path) {
    given().get(path).then().statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {MAKES, MODELS})
  void onlyAMemberSeesTheLists(final String path) {
    given().auth().oauth2(TestIdentity.token("eve", "customer")).get(path).then().statusCode(403);
  }

  /** The other tests run the scripts on an empty database. */
  @Test
  void aDatabaseThatHasCarsGetsTheListsAndNoCarIsChanged() {
    scriptsUntil("9").migrate();
    db.execute(
        "INSERT INTO had_cars.t_car"
            + " (car_id, owner_id, idempotency_key, name, make, model, created_at)"
            + " VALUES (gen_random_uuid(), 'anna', 'click-from-before', 'Family car', 'my own make',"
            + " 'skoda oktavia', now())");
    final var before = db.fetch("SELECT * FROM had_cars.t_car").intoMaps();

    scriptsUntil("latest").migrate();

    assertThat(before).hasSize(1);
    final var expected = new HashMap<>(before.getFirst());
    expected.put("make_key", null);
    expected.put("model_key", null);
    assertThat(db.fetch("SELECT * FROM had_cars.t_car").intoMaps()).containsExactly(expected);
    assertThat(db.fetchValue("SELECT count(*) FROM had_cars.t_make"))
        .isEqualTo(db.fetchValue("SELECT count(*) FROM t_make"));
  }

  private Flyway scriptsUntil(final String version) {
    return ScriptSettings.flyway()
        .dataSource(dataSource)
        .schemas("had_cars")
        .locations("filesystem:../db-migration/common")
        .target(version)
        .load();
  }
}
