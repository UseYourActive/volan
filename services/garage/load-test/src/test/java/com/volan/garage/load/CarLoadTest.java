package com.volan.garage.load;

import static io.gatling.javaapi.core.CoreDsl.StringBody;
import static io.gatling.javaapi.core.CoreDsl.constantUsersPerSec;
import static io.gatling.javaapi.core.CoreDsl.global;
import static io.gatling.javaapi.core.CoreDsl.jsonPath;
import static io.gatling.javaapi.core.CoreDsl.rampUsersPerSec;
import static io.gatling.javaapi.core.CoreDsl.scenario;
import static io.gatling.javaapi.http.HttpDsl.http;
import static io.gatling.javaapi.http.HttpDsl.status;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.volan.testdata.TestData;
import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.core.Simulation;
import io.gatling.javaapi.http.HttpProtocolBuilder;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** The target is docs/quality/0001. TEST_TOKEN holds the token of a member. */
public class CarLoadTest extends Simulation {

  private static final int USERS_PER_SECOND = Integer.getInteger("usersPerSecond", 25);
  private static final int SECONDS = Integer.getInteger("seconds", 60);

  /** Real cars differ: some owners say everything about them, others only a name. */
  private static final TestData DATA = TestData.of(1);

  private static final ObjectMapper JSON =
      new ObjectMapper().setDefaultPropertyInclusion(JsonInclude.Include.NON_NULL);

  private final HttpProtocolBuilder service =
      http.baseUrl(System.getProperty("baseUrl", "http://127.0.0.1:8080"))
          .authorizationHeader("Bearer " + System.getenv("TEST_TOKEN"));

  // The key is not the one of the generator: a second run would add no car
  private final ScenarioBuilder members =
      scenario("add a car and look at it")
          .exec(session -> session.set("key", UUID.randomUUID().toString()).set("car", car()))
          .exec(
              http("add")
                  .post("/garage/v1/cars")
                  .header("Idempotency-Key", "#{key}")
                  .body(StringBody("#{car}"))
                  .asJson()
                  .check(status().is(201), jsonPath("$.carId").saveAs("carId")))
          .exec(http("look").get("/garage/v1/cars/#{carId}").check(status().is(200)));

  /** What the owner does not say is left out, as the client does it. */
  private static synchronized String car() {
    final ObjectNode details = JSON.valueToTree(DATA.car());
    details.remove(List.of("key", "owner"));
    return details.toString();
  }

  {
    setUp(
            members.injectOpen(
                rampUsersPerSec(1).to(USERS_PER_SECOND).during(Duration.ofSeconds(10)),
                constantUsersPerSec(USERS_PER_SECOND).during(Duration.ofSeconds(SECONDS))))
        .protocols(service)
        .assertions(
            global().failedRequests().count().is(0L),
            global().responseTime().percentile(95.0).lt(200));
  }
}
