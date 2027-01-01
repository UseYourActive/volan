package com.volan.garage.bm.share.entity;

import java.util.UUID;

/** The wish to share a car. */
public record ShareRequestDO(
    UUID carId, String ownerId, String idempotencyKey, ShareDetailsDO details) {}
