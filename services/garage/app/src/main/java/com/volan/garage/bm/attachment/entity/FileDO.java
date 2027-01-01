package com.volan.garage.bm.attachment.entity;

/**
 * What there is to say about a file without its content.
 *
 * @param name can say anything, so it never goes into the log; null when none was sent
 * @param sha256 tells whether another file is the same one
 */
public record FileDO(FileKind kind, String name, int sizeBytes, String sha256) {}
