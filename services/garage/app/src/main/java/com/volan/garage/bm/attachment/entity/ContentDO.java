package com.volan.garage.bm.attachment.entity;

import java.io.InputStream;

/** A file as it is stored, to be sent once. */
public record ContentDO(String name, FileKind kind, InputStream bytes) {}
