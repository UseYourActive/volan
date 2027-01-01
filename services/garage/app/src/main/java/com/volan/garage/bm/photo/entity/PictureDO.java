package com.volan.garage.bm.photo.entity;

import com.volan.garage.bm.attachment.entity.FileKind;

/** A picture without hidden data. */
public record PictureDO(FileKind kind, byte[] content) {}
