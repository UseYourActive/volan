package com.volan.garage.bm.photo.control;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.attachment.entity.FileKind;
import com.volan.garage.bm.photo.entity.PhotoErrorCode;
import com.volan.garage.bm.photo.entity.PictureDO;

/**
 * Takes out of a picture what nobody sees in it, such as the position where it was taken. The
 * clients do so too; this is the second lock. The pixels are neither read nor changed.
 */
final class PictureCleaningBA {

  private PictureCleaningBA() {}

  /**
   * @throws BusinessException when it is no JPEG and no PNG, or is cut off or broken
   */
  static PictureDO clean(final byte[] file) {
    final FileKind kind = FileKind.of(file).orElseThrow(PictureCleaningBA::refused);
    return new PictureDO(
        kind,
        switch (kind) {
          case JPEG -> JpegCleaningBA.clean(file);
          case PNG -> PngCleaningBA.clean(file);
          case PDF -> throw refused();
        });
  }

  static BusinessException refused() {
    return new BusinessException(
        PhotoErrorCode.FILE_KIND_NOT_ALLOWED, "Only a complete JPEG or PNG is kept");
  }
}
