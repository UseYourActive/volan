package com.volan.garage.bm.alert.entity;

import java.util.UUID;

/**
 * A phone that still has to be told to look.
 *
 * @param tries how often somebody began to send it, this time included
 */
public record WakeBE(UUID id, UUID phoneId, String ownerId, int tries) {}
