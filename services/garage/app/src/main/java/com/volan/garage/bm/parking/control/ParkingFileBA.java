package com.volan.garage.bm.parking.control;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.StreamReadFeature;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.deser.std.StdDeserializer;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.databind.module.SimpleModule;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.volan.garage.bm.parking.entity.ParkingCityDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalTime;
import java.time.MonthDay;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.time.temporal.TemporalQuery;
import java.util.List;

/**
 * Reads the file of the cities more strictly than requests are read: with a typo such as {@code
 * mostMinute} a zone would silently have no longest stay.
 */
@ApplicationScoped
public class ParkingFileBA {

  private static final ObjectMapper STRICT =
      JsonMapper.builder()
          .addModule(new JavaTimeModule())
          .addModule(
              new SimpleModule()
                  .addDeserializer(
                      LocalTime.class, new InForm<>(LocalTime.class, "HH:mm", LocalTime::from))
                  .addDeserializer(
                      MonthDay.class, new InForm<>(MonthDay.class, "MM-dd", MonthDay::from)))
          .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
          .enable(
              DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
              DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES,
              DeserializationFeature.FAIL_ON_NUMBERS_FOR_ENUMS,
              DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
          .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
          .disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
          .build();

  public List<ParkingCityDO> read(final InputStream file) throws IOException {
    return List.copyOf(STRICT.readValue(file, new TypeReference<List<ParkingCityDO>>() {}));
  }

  /** Only this form: the usual ones also take seconds, and want "--10-01" for a day of the year. */
  private static final class InForm<T> extends StdDeserializer<T> {

    private static final long serialVersionUID = 1L;

    private final transient DateTimeFormatter form;
    private final transient TemporalQuery<T> as;

    InForm(final Class<T> type, final String form, final TemporalQuery<T> as) {
      super(type);
      this.form = DateTimeFormatter.ofPattern(form).withResolverStyle(ResolverStyle.STRICT);
      this.as = as;
    }

    @Override
    public T deserialize(final JsonParser json, final DeserializationContext context)
        throws IOException {
      return form.parse(json.getText(), as);
    }
  }
}
