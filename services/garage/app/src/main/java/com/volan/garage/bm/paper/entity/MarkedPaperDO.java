package com.volan.garage.bm.paper.entity;

/**
 * A paper with what the others of its car say about it.
 *
 * @param current it counts for its kind; the others are history
 */
public record MarkedPaperDO(PaperBE paper, boolean current) {}
