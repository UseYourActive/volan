package com.volan.garage.testing;

import static org.assertj.core.api.Assertions.assertThat;

import io.opentelemetry.api.metrics.Meter;
import io.opentelemetry.sdk.common.CompletableResultCode;
import io.opentelemetry.sdk.metrics.InstrumentType;
import io.opentelemetry.sdk.metrics.SdkMeterProvider;
import io.opentelemetry.sdk.metrics.data.AggregationTemporality;
import io.opentelemetry.sdk.metrics.data.MetricData;
import io.opentelemetry.sdk.metrics.export.MetricExporter;
import io.opentelemetry.sdk.metrics.export.PeriodicMetricReader;
import java.time.Duration;
import java.util.Collection;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/** What would be sent to OpenObserve. */
public final class Measurements implements MetricExporter {

  private final Map<String, Double> last = new ConcurrentHashMap<>();
  private final SdkMeterProvider provider =
      SdkMeterProvider.builder()
          .registerMetricReader(
              PeriodicMetricReader.builder(this).setInterval(Duration.ofDays(1)).build())
          .build();

  public Meter meter() {
    return provider.get("test");
  }

  /** Each measurement by its name, as it is now. */
  public Map<String, Double> now() {
    last.clear();
    assertThat(provider.forceFlush().join(10, TimeUnit.SECONDS).isSuccess()).isTrue();
    return Map.copyOf(last);
  }

  @Override
  public CompletableResultCode export(final Collection<MetricData> metrics) {
    for (final MetricData metric : metrics) {
      metric
          .getDoubleGaugeData()
          .getPoints()
          .forEach(point -> last.put(metric.getName(), point.getValue()));
      metric
          .getLongSumData()
          .getPoints()
          .forEach(point -> last.merge(metric.getName(), (double) point.getValue(), Double::sum));
    }
    return CompletableResultCode.ofSuccess();
  }

  @Override
  public AggregationTemporality getAggregationTemporality(final InstrumentType type) {
    return AggregationTemporality.CUMULATIVE;
  }

  @Override
  public CompletableResultCode flush() {
    return CompletableResultCode.ofSuccess();
  }

  @Override
  public CompletableResultCode shutdown() {
    return CompletableResultCode.ofSuccess();
  }

  @Override
  public void close() {
    provider.close();
  }
}
