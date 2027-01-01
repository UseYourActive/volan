package com.volan.garage.bm.attachment.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.TooLargeException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import org.junit.jupiter.api.Test;

class FileReadingBATest {

  private final FileReadingBA reading = new FileReadingBA();

  @Test
  void tenMegabytesAreReadAndNotOneByteMore() {
    final byte[] most = new byte[10_485_760];

    assertThat(reading.read(new ByteArrayInputStream(most))).isEqualTo(most);
    assertThatThrownBy(() -> reading.read(new ByteArrayInputStream(new byte[10_485_761])))
        .isInstanceOf(TooLargeException.class);
  }

  @Test
  void aFileWithoutAnEndIsNotReadToTheEnd() {
    final InputStream endless =
        new InputStream() {
          @Override
          public int read() {
            return 'x';
          }

          @Override
          public int read(final byte[] into, final int from, final int most) {
            return most;
          }
        };

    assertThatThrownBy(() -> reading.read(endless)).isInstanceOf(TooLargeException.class);
  }

  @Test
  void aConnectionThatBreaksIsNoFaultOfOurs() {
    final InputStream broken =
        new InputStream() {
          @Override
          public int read() throws IOException {
            throw new IOException("Connection was closed");
          }
        };

    assertThatThrownBy(() -> reading.read(broken)).isInstanceOf(InvalidFieldException.class);
  }
}
