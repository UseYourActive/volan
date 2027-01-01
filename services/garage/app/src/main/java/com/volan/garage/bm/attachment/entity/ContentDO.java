package com.volan.garage.bm.attachment.entity;

import java.io.InputStream;

/** The file as it came, to be sent once. */
public record ContentDO(String name, FileKind kind, InputStream bytes) {}
