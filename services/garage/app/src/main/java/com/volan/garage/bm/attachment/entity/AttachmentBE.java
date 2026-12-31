package com.volan.garage.bm.attachment.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A file of a paper, a fill or an expense, without its content.
 *
 * @param position grows with every attachment that is added
 */
public record AttachmentBE(UUID id, long position, EntryDO entry, FileDO file, Instant addedAt) {}
