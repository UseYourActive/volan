package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.FileKind;
import jakarta.enterprise.context.ApplicationScoped;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Locale;
import java.util.regex.Pattern;

/** The names of files: what is kept of the one that was sent, and the one shown without it. */
@ApplicationScoped
public class FileNameBA {

  private static final String FIELD = "Attachment-Name";
  private static final int MOST_CHARACTERS = 100;

  /** What the decoder writes for bytes that are not UTF-8. */
  private static final String UNREADABLE = "\uFFFD";

  /** Line breaks and other control characters, and those that turn the direction of a text. */
  private static final Pattern INVISIBLE =
      Pattern.compile(
          "[\\p{Cc}\\p{Zl}\\p{Zp}\\x{061C}\\x{200E}\\x{200F}\\x{202A}-\\x{202E}\\x{2066}-\\x{2069}]");

  private final AttachmentsConfig config;

  public FileNameBA(final AttachmentsConfig config) {
    this.config = config;
  }

  /**
   * @param encoded percent-encoded UTF-8, or null
   * @return without a path and without invisible characters; null when nothing is left
   */
  public String clean(final String encoded) {
    if (encoded == null) {
      return null;
    }
    final String visible = INVISIBLE.matcher(decode(encoded)).replaceAll("");
    final int path = Math.max(visible.lastIndexOf('/'), visible.lastIndexOf('\\'));
    final String name = visible.substring(path + 1).strip();
    if (name.isEmpty() || ".".equals(name) || "..".equals(name)) {
      return null;
    }
    if (name.codePointCount(0, name.length()) > MOST_CHARACTERS) {
      throw new InvalidFieldException(FIELD, "must have at most 100 characters");
    }
    return name;
  }

  private static String decode(final String encoded) {
    try {
      // A plus is a plus: only forms write a space like that.
      final String name = URLDecoder.decode(encoded.replace("+", "%2B"), StandardCharsets.UTF_8);
      if (!name.contains(UNREADABLE)) {
        return name;
      }
    } catch (final IllegalArgumentException _) {
      // Its message holds the name, so it is not passed on.
    }
    throw new InvalidFieldException(FIELD, "must be percent-encoded UTF-8");
  }

  /** The name it was sent with, or one like pdf-2026-12-31.pdf. */
  public String shown(final AttachmentBE attachment) {
    final String name = attachment.file().name();
    if (name != null) {
      return name;
    }
    final FileKind kind = attachment.file().kind();
    return "%s-%s.%s"
        .formatted(
            kind.name().toLowerCase(Locale.ROOT),
            LocalDate.ofInstant(attachment.addedAt(), config.timeZone()),
            kind.extension());
  }
}
