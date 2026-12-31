package com.volan.garage.bm.make.entity;

import java.util.List;

/**
 * The name under which cars are sold, not the company that builds them: a Dacia is not a Renault.
 *
 * @param key never changes, also when the name is corrected
 * @param searchNames what people also type for it
 */
public record MakeDO(String key, String name, List<String> searchNames) {}
