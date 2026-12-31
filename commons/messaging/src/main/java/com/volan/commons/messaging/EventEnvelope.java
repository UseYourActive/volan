package com.volan.commons.messaging;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.UUID;

/**
 * What travels between services.
 *
 * @param id the same for every repeat, so a receiver can recognise it
 * @param key events with the same key arrive in the order they happened
 */
public record EventEnvelope(
    UUID id, String type, String key, Instant occurredAt, String requestId, JsonNode payload) {}
