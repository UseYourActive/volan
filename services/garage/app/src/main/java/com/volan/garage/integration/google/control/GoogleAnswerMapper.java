package com.volan.garage.integration.google.control;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.MissingNode;
import com.volan.garage.integration.google.entity.GoogleAnswer;
import com.volan.garage.integration.google.entity.GoogleAnswerDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Duration;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.StreamSupport;

/** What the answers of Google mean. */
@ApplicationScoped
public class GoogleAnswerMapper {

  private static final int OK = 200;
  private static final int BAD_REQUEST = 400;
  private static final int NOT_FOUND = 404;
  private static final int TOO_MANY = 429;
  private static final int SERVER_ERROR = 500;
  private static final String UNREGISTERED = "UNREGISTERED";
  private static final Pattern CODE = Pattern.compile("[A-Za-z_]{1,64}");
  private static final Pattern SECONDS = Pattern.compile("\\d{1,6}");

  private final ObjectMapper json;

  public GoogleAnswerMapper(final ObjectMapper json) {
    this.json = json;
  }

  /** The answer to a message. */
  public GoogleAnswerDO ofMessage(
      final int status, final String body, final Optional<String> retryAfter) {
    final String code = codeOf(body);
    return new GoogleAnswerDO(meaning(status, code), detail(status, code), wait(retryAfter));
  }

  /** The answer to the question for a token, when it brought none. */
  public GoogleAnswerDO ofNoToken(
      final int status, final String body, final Optional<String> retryAfter) {
    final boolean refused = status >= BAD_REQUEST && status < SERVER_ERROR && status != TOO_MANY;
    return new GoogleAnswerDO(
        refused ? GoogleAnswer.NO_ACCESS : GoogleAnswer.AWAY,
        "no token, " + detail(status, known(read(body).path("error").asText())),
        wait(retryAfter));
  }

  /** There was no answer. */
  public GoogleAnswerDO ofSilence(final String why) {
    return new GoogleAnswerDO(GoogleAnswer.AWAY, why, Duration.ZERO);
  }

  /** A 404 without the code is a wrong project or address of ours: no phone may go for that. */
  private static GoogleAnswer meaning(final int status, final String code) {
    if (status == OK) {
      return GoogleAnswer.SENT;
    }
    if (status == NOT_FOUND && code.equals(UNREGISTERED)) {
      return GoogleAnswer.ADDRESS_UNKNOWN;
    }
    if (status == BAD_REQUEST) {
      return GoogleAnswer.REFUSED;
    }
    return status == TOO_MANY || status >= SERVER_ERROR
        ? GoogleAnswer.AWAY
        : GoogleAnswer.NO_ACCESS;
  }

  private String codeOf(final String body) {
    return StreamSupport.stream(read(body).path("error").path("details").spliterator(), false)
        .map(detail -> detail.path("errorCode").asText())
        .filter(code -> !code.isEmpty())
        .findFirst()
        .map(GoogleAnswerMapper::known)
        .orElse("");
  }

  private JsonNode read(final String body) {
    try {
      return json.readTree(body);
    } catch (final JsonProcessingException _) {
      return MissingNode.getInstance();
    }
  }

  /** Only what looks like a code gets into the log. */
  private static String known(final String code) {
    return CODE.matcher(code).matches() ? code : "";
  }

  private static String detail(final int status, final String code) {
    return ("HTTP " + status + " " + code).strip();
  }

  /** Google may also say a date; then our own pause is enough. */
  private static Duration wait(final Optional<String> retryAfter) {
    return retryAfter
        .filter(text -> SECONDS.matcher(text).matches())
        .map(text -> Duration.ofSeconds(Long.parseLong(text)))
        .orElse(Duration.ZERO);
  }
}
