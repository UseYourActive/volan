package com.volan.garage.bm.make.entity;

import java.util.List;

/**
 * A model of one make, over all its generations and bodies.
 *
 * @param key unique within its make; it never changes, also when the name is corrected
 * @param searchNames what people also type for it
 */
public record ModelDO(String key, String name, List<String> searchNames) {}
