package com.volan.garage.bm.attachment.entity;

import com.volan.commons.error.ErrorCode;

public enum AttachmentErrorCode implements ErrorCode {
  ATTACHMENT_NOT_FOUND,
  FILE_KIND_NOT_ALLOWED,
  IDEMPOTENCY_KEY_REUSED,
  TOO_MANY_ATTACHMENTS
}
