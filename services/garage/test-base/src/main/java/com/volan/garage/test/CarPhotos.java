package com.volan.garage.test;

import io.restassured.http.ContentType;
import io.restassured.response.Response;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.zip.CRC32;
import javax.imageio.ImageIO;

/** What members do with the picture of a car, as a client of the running service does it. */
public final class CarPhotos {

  /** 3 MB, the most a picture can have. */
  public static final int MOST_BYTES = 3_145_728;

  /** Where the first chunk of a PNG after IHDR begins. */
  private static final int AFTER_IHDR = 33;

  private CarPhotos() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/photo";
  }

  /** A made-up picture, from transparent at the left to solid at the right. */
  public static byte[] png() {
    final BufferedImage image = new BufferedImage(64, 40, BufferedImage.TYPE_INT_ARGB);
    for (int y = 0; y < image.getHeight(); y++) {
      for (int x = 0; x < image.getWidth(); x++) {
        image.setRGB(x, y, x * 4 << 24 | y * 6 << 8 | 0xFF);
      }
    }
    final ByteArrayOutputStream file = new ByteArrayOutputStream();
    try {
      ImageIO.write(image, "png", file);
    } catch (final IOException e) {
      throw new UncheckedIOException(e);
    }
    return file.toByteArray();
  }

  /** The same picture with one more chunk, such as tEXt, which is hidden data. */
  public static byte[] pngWith(final String type, final byte[] data) {
    final byte[] png = png();
    final byte[] name = type.getBytes(StandardCharsets.US_ASCII);
    final CRC32 checksum = new CRC32();
    checksum.update(name);
    checksum.update(data);
    return ByteBuffer.allocate(png.length + data.length + 12)
        .put(png, 0, AFTER_IHDR)
        .putInt(data.length)
        .put(name)
        .put(data)
        .putInt((int) checksum.getValue())
        .put(png, AFTER_IHDR, png.length - AFTER_IHDR)
        .array();
  }

  /** The same picture with exactly so many bytes, all of which are kept. */
  public static byte[] pngOf(final int size) {
    return pngWith("iCCP", new byte[size - png().length - 12]);
  }

  public static Response put(final String member, final UUID carId, final byte[] file) {
    return Cars.member(member).contentType(ContentType.BINARY).body(file).put(path(carId));
  }

  public static Response open(final String member, final UUID carId) {
    return Cars.member(member).get(path(carId));
  }

  public static Response delete(final String member, final UUID carId) {
    return Cars.member(member).delete(path(carId));
  }
}
