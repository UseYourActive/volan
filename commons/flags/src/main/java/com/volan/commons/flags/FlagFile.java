package com.volan.commons.flags;

import dev.openfeature.contrib.tools.flagd.api.FlagStoreException;
import dev.openfeature.contrib.tools.flagd.core.FlagdCore;
import dev.openfeature.sdk.EvaluationContext;
import dev.openfeature.sdk.FeatureProvider;
import dev.openfeature.sdk.Metadata;
import dev.openfeature.sdk.ProviderEvaluation;
import dev.openfeature.sdk.Value;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import org.jboss.logging.Logger;

/**
 * Flags from a file in the format of flagd. Kubernetes replaces the file while the service runs, so
 * it is read again every few seconds, by the next question and without a thread of its own.
 *
 * <p>A file that cannot be read changes nothing: the last good flags stay.
 */
class FlagFile implements FeatureProvider {

  private static final Logger LOG = Logger.getLogger(FlagFile.class);

  private final Path file;
  private final long lookEveryNanos;

  private volatile FlagdCore flags = new FlagdCore();
  private String text = "";
  private long lookedAt;
  private boolean broken;

  FlagFile(final FlagsConfig config) {
    this.file = config.file().orElse(null);
    this.lookEveryNanos = config.lookEvery().toNanos();
    this.lookedAt = System.nanoTime() - lookEveryNanos;
  }

  private synchronized FlagdCore current() {
    if (file == null || System.nanoTime() - lookedAt < lookEveryNanos) {
      return flags;
    }
    lookedAt = System.nanoTime();
    try {
      final String now = Files.readString(file);
      if (broken || !now.equals(text)) {
        final FlagdCore next = new FlagdCore();
        next.setFlags(now);
        flags = next;
        text = now;
        broken = false;
        LOG.infof("Flags read from %s", file);
      }
    } catch (final IOException | FlagStoreException e) {
      // Once per fault, not every few seconds.
      if (!broken && text.isEmpty() && e instanceof NoSuchFileException) {
        LOG.warnf("There is no %s, so every flag has the value in the code", file);
      } else if (!broken) {
        LOG.errorf(e, "The flags in %s cannot be read, the last good ones stay", file);
      }
      broken = true;
    }
    return flags;
  }

  @Override
  public Metadata getMetadata() {
    return () -> "file";
  }

  @Override
  public ProviderEvaluation<Boolean> getBooleanEvaluation(
      final String key, final Boolean otherwise, final EvaluationContext context) {
    return current().resolveBooleanValue(key, otherwise, context);
  }

  @Override
  public ProviderEvaluation<String> getStringEvaluation(
      final String key, final String otherwise, final EvaluationContext context) {
    return current().resolveStringValue(key, otherwise, context);
  }

  @Override
  public ProviderEvaluation<Integer> getIntegerEvaluation(
      final String key, final Integer otherwise, final EvaluationContext context) {
    return current().resolveIntegerValue(key, otherwise, context);
  }

  @Override
  public ProviderEvaluation<Double> getDoubleEvaluation(
      final String key, final Double otherwise, final EvaluationContext context) {
    return current().resolveDoubleValue(key, otherwise, context);
  }

  @Override
  public ProviderEvaluation<Value> getObjectEvaluation(
      final String key, final Value otherwise, final EvaluationContext context) {
    return current().resolveObjectValue(key, otherwise, context);
  }
}
