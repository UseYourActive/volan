package com.volan.garage.bm.takeover.entity;

/**
 * An import with what is left of it.
 *
 * @param entries how many of its entries exist
 */
public record CountedImportDO(ImportBE done, int entries) {}
