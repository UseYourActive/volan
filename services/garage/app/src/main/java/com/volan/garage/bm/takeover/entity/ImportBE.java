package com.volan.garage.bm.takeover.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * Many entries of a car that were taken over at once.
 *
 * @param contentHash stands for what was sent
 */
public record ImportBE(UUID id, ImportKind kind, String contentHash, Instant importedAt) {}
