package com.volan.garage.testing;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.CRC32;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;

/** Made-up pictures, drawn here, with everything a camera or a program hides in one. */
public final class Pictures {

  /** Where the first chunk of a PNG after IHDR begins. */
  private static final int AFTER_IHDR = 33;

  private Pictures() {}

  /** From transparent at the left to solid at the right, in many colours. */
  public static byte[] png() {
    final BufferedImage image = new BufferedImage(64, 40, BufferedImage.TYPE_INT_ARGB);
    for (int y = 0; y < image.getHeight(); y++) {
      for (int x = 0; x < image.getWidth(); x++) {
        image.setRGB(x, y, x * 4 << 24 | y * 6 << 16 | x * 3 << 8 | 255 - y);
      }
    }
    return written("png", image, false);
  }

  public static byte[] jpeg() {
    return written("jpeg", solid(), false);
  }

  /** Its pixels come in several parts, with segments between them. */
  public static byte[] progressiveJpeg() {
    return written("jpeg", solid(), true);
  }

  private static BufferedImage solid() {
    final BufferedImage image = new BufferedImage(64, 40, BufferedImage.TYPE_INT_RGB);
    for (int y = 0; y < image.getHeight(); y++) {
      for (int x = 0; x < image.getWidth(); x++) {
        image.setRGB(x, y, x * 4 << 16 | y * 6 << 8 | x * y % 256);
      }
    }
    return image;
  }

  private static byte[] written(
      final String format, final BufferedImage image, final boolean progressive) {
    final ByteArrayOutputStream file = new ByteArrayOutputStream();
    final ImageWriter writer = ImageIO.getImageWritersByFormatName(format).next();
    try (ImageOutputStream out = ImageIO.createImageOutputStream(file)) {
      final ImageWriteParam how = writer.getDefaultWriteParam();
      if (progressive) {
        how.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
      }
      writer.setOutput(out);
      writer.write(null, new IIOImage(image, null, null), how);
    } catch (final IOException e) {
      throw new UncheckedIOException(e);
    } finally {
      writer.dispose();
    }
    return file.toByteArray();
  }

  /** Every pixel with its transparency, row by row. */
  public static int[] pixels(final byte[] file) {
    try {
      final BufferedImage image = ImageIO.read(new ByteArrayInputStream(file));
      return image.getRGB(0, 0, image.getWidth(), image.getHeight(), null, 0, image.getWidth());
    } catch (final IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** A segment of a JPEG: its marker, such as 0xE1 for APP1, its length and the text. */
  public static byte[] segment(final int marker, final String text) {
    final byte[] data = text.getBytes(StandardCharsets.ISO_8859_1);
    return ByteBuffer.allocate(data.length + 4)
        .put((byte) 0xFF)
        .put((byte) marker)
        .putShort((short) (data.length + 2))
        .put(data)
        .array();
  }

  /** A chunk of a PNG: its length, its type, the data and the checksum. */
  public static byte[] chunk(final String type, final byte[] data) {
    final byte[] name = type.getBytes(StandardCharsets.US_ASCII);
    final CRC32 checksum = new CRC32();
    checksum.update(name);
    checksum.update(data);
    return ByteBuffer.allocate(data.length + 12)
        .putInt(data.length)
        .put(name)
        .put(data)
        .putInt((int) checksum.getValue())
        .array();
  }

  public static byte[] chunk(final String type, final String text) {
    return chunk(type, text.getBytes(StandardCharsets.ISO_8859_1));
  }

  /** The JPEG with these segments right after its first two bytes. */
  public static byte[] jpegWith(final byte[] jpeg, final byte[]... segments) {
    return with(jpeg, 2, segments);
  }

  /** The PNG with these chunks right after IHDR. */
  public static byte[] pngWith(final byte[] png, final byte[]... chunks) {
    return with(png, AFTER_IHDR, chunks);
  }

  private static byte[] with(final byte[] file, final int at, final byte[]... added) {
    return joined(
        Arrays.copyOf(file, at), joined(added), Arrays.copyOfRange(file, at, file.length));
  }

  public static byte[] joined(final byte[]... parts) {
    final ByteArrayOutputStream all = new ByteArrayOutputStream();
    for (final byte[] part : parts) {
      all.writeBytes(part);
    }
    return all.toByteArray();
  }

  /** A PNG of exactly so many bytes, all of which are kept: its colour profile is that long. */
  public static byte[] pngOf(final int size) {
    final byte[] small = png();
    return pngWith(small, chunk("iCCP", new byte[size - small.length - 12]));
  }

  public static String text(final byte[] file) {
    return new String(file, StandardCharsets.ISO_8859_1);
  }
}
