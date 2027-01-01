package com.volan.garage.integration.google.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.garage.integration.google.entity.GoogleAnswer;
import com.volan.garage.integration.google.entity.GoogleAnswerDO;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GoogleAnswerMapperTest {

  private final GoogleAnswerMapper mapper = new GoogleAnswerMapper(new ObjectMapper());

  private static String error(final String code) {
    return """
    {"error":{"message":"about an-address","details":[{"@type":"other"},{"errorCode":"%s"}]}}
    """
        .formatted(code);
  }

  @ParameterizedTest
  @CsvSource({
    "200,,SENT",
    "400,INVALID_ARGUMENT,REFUSED",
    "401,THIRD_PARTY_AUTH_ERROR,NO_ACCESS",
    "403,SENDER_ID_MISMATCH,NO_ACCESS",
    "404,UNREGISTERED,ADDRESS_UNKNOWN",
    "404,NOT_FOUND,NO_ACCESS",
    "403,UNREGISTERED,NO_ACCESS",
    "302,,NO_ACCESS",
    "429,QUOTA_EXCEEDED,AWAY",
    "500,INTERNAL,AWAY",
    "503,UNAVAILABLE,AWAY"
  })
  void eachAnswerToAMessageHasItsMeaning(
      final int status, final String code, final GoogleAnswer meaning) {
    assertThat(mapper.ofMessage(status, error(code), Optional.empty()).answer()).isEqualTo(meaning);
  }

  @ParameterizedTest
  @CsvSource({"''", "<html></html>", "[]", "'{\"error\":\"UNREGISTERED\"}'"})
  void a404WithoutTheCodeSaysNothingAboutThePhone(final String body) {
    assertThat(mapper.ofMessage(404, body, Optional.empty()).answer())
        .isEqualTo(GoogleAnswer.NO_ACCESS);
  }

  @ParameterizedTest
  @CsvSource({"200,AWAY", "400,NO_ACCESS", "401,NO_ACCESS", "429,AWAY", "500,AWAY"})
  void withoutATokenTheKeyIsWrongOrGoogleIsAway(final int status, final GoogleAnswer meaning) {
    assertThat(mapper.ofNoToken(status, "{\"error\":\"invalid_grant\"}", Optional.empty()).answer())
        .isEqualTo(meaning);
  }

  @Test
  void theDetailHoldsOnlyStatusAndCode() {
    assertThat(mapper.ofMessage(503, error("UNAVAILABLE"), Optional.empty()).detail())
        .isEqualTo("HTTP 503 UNAVAILABLE");
    assertThat(mapper.ofMessage(400, error("no code: an-address"), Optional.empty()).detail())
        .isEqualTo("HTTP 400");
    assertThat(mapper.ofNoToken(400, "{\"error\":\"invalid_grant\"}", Optional.empty()).detail())
        .isEqualTo("no token, HTTP 400 invalid_grant");
  }

  @Test
  void onlySecondsSayHowLongToWait() {
    assertThat(waits("120")).hasMinutes(2);
    assertThat(waits("Fri, 01 Jan 2027 07:00:00 GMT")).isZero();
    assertThat(waits("99999999999999999999")).isZero();
  }

  private Duration waits(final String retryAfter) {
    final GoogleAnswerDO answer = mapper.ofMessage(503, "", Optional.of(retryAfter));
    return answer.waitAtLeast();
  }
}
