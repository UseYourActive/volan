package com.volan.garage.bm.make.entity;

import java.util.List;

/**
 * Who builds cars.
 *
 * @param key never changes, also when the name is corrected
 * @param searchNames what people also type for it
 */
public record MakeDO(String key, String name, List<String> searchNames) {}
