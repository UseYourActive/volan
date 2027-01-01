package com.volan.garage.bm.photo.entity;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.attachment.entity.FileKind;
import org.junit.jupiter.api.Test;

class PictureDOTest {

  private static final PictureDO PICTURE = new PictureDO(FileKind.PNG, new byte[] {81, 82, 83});

  @Test
  void theSameBytesAreTheSamePicture() {
    final PictureDO same = new PictureDO(FileKind.PNG, new byte[] {81, 82, 83});

    assertThat(same).isEqualTo(PICTURE).hasSameHashCodeAs(PICTURE);
  }

  @Test
  void anotherKindOrOtherBytesAreAnotherPicture() {
    final PictureDO otherKind = new PictureDO(FileKind.JPEG, new byte[] {81, 82, 83});
    final PictureDO otherBytes = new PictureDO(FileKind.PNG, new byte[] {81, 82, 84});

    assertThat(PICTURE).isNotEqualTo(otherKind).isNotEqualTo(otherBytes).isNotEqualTo("a picture");
    assertThat(PICTURE.hashCode())
        .isNotEqualTo(otherKind.hashCode())
        .isNotEqualTo(otherBytes.hashCode());
  }

  @Test
  void itsTextDoesNotShowTheContent() {
    assertThat(PICTURE).hasToString("PictureDO[kind=PNG, 3 bytes]");
  }
}
