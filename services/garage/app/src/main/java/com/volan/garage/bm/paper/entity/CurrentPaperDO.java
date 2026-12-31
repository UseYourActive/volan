package com.volan.garage.bm.paper.entity;

import java.util.UUID;

/** The paper that counts for its kind, with the car it belongs to and no more than its end. */
public record CurrentPaperDO(UUID carId, UUID paperId, PaperKind kind, PaperPlaceDO place) {}
