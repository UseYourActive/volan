package com.volan.garage.bm.car.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A car. It belongs to one person.
 *
 * @param plate null when the owner gave none
 */
public record CarBE(UUID id, String ownerId, String name, String plate, Instant createdAt) {}
