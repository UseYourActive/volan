package com.volan.garage.bm.attachment.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.attachment.entity.AttachmentBE;
import com.volan.garage.bm.attachment.entity.EntryDO;
import com.volan.garage.bm.attachment.entity.EntryKind;
import com.volan.garage.bm.attachment.entity.FileDO;
import com.volan.garage.bm.attachment.entity.FileKind;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class FileNameBATest {

  private final FileNameBA names = new FileNameBA(new TestConfig(5));

  private String cleaned(final String name) {
    return names.clean(URLEncoder.encode(name, StandardCharsets.UTF_8).replace("+", "%20"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"bill.pdf", "Застраховка 2026.pdf", "a \"b\" 'c'.pdf", "1+1=2 100%.pdf", "🚗.jpg"})
  void aNameStaysAsItIs(final String name) {
    assertThat(cleaned(name)).isEqualTo(name);
  }

  @ParameterizedTest
  @CsvSource({
    "../../etc/passwd, passwd",
    "C:\\Users\\anna\\bill.pdf, bill.pdf",
    "/bill.pdf, bill.pdf",
    "a/b\\c.pdf, c.pdf",
    "'  bill.pdf  ', bill.pdf"
  })
  void thePathBeforeItIsRemoved(final String name, final String kept) {
    assertThat(cleaned(name)).isEqualTo(kept);
  }

  @Test
  void invisibleCharactersAreRemoved() {
    assertThat(cleaned("a\r\nb\u0000c\u007Fd\u0085e\u2028f\u202Eg\u2066h\u200Fi.pdf"))
        .isEqualTo("abcdefghi.pdf");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "  ", ".", "..", "../", "a/..", "\n", ".\u0000."})
  void aNameWithNothingLeftIsNone(final String name) {
    assertThat(cleaned(name)).isNull();
  }

  @Test
  void aPlusIsAPlus() {
    assertThat(names.clean("1+1.pdf")).isEqualTo("1+1.pdf");
  }

  @Test
  void aNameHasAtMostAHundredCharactersWithoutItsPath() {
    assertThat(cleaned("folder/" + "🚗".repeat(100))).isEqualTo("🚗".repeat(100));
    assertThatThrownBy(() -> cleaned("ж".repeat(101))).isInstanceOf(InvalidFieldException.class);
  }

  @ParameterizedTest
  @ValueSource(strings = {"secret%", "secret%4", "secret%zz", "secret%FF", "secret%D0"})
  void whatIsNotPercentEncodedUtf8IsRefusedWithoutRepeatingIt(final String broken) {
    assertThatThrownBy(() -> names.clean(broken))
        .isInstanceOf(InvalidFieldException.class)
        .hasNoCause()
        .hasMessageNotContaining("secret");
  }

  @Test
  void withoutANameKindAndDayInBulgariaAreShown() {
    assertThat(names.shown(attachment(null, "2026-12-31T21:59:59Z")))
        .isEqualTo("jpeg-2026-12-31.jpg");
    assertThat(names.shown(attachment(null, "2026-12-31T22:00:00Z")))
        .isEqualTo("jpeg-2027-01-01.jpg");
    assertThat(names.shown(attachment("bill", "2026-12-31T22:00:00Z"))).isEqualTo("bill");
  }

  private static AttachmentBE attachment(final String name, final String addedAt) {
    return new AttachmentBE(
        UUID.randomUUID(),
        1,
        new EntryDO(EntryKind.FILL, UUID.randomUUID()),
        new FileDO(FileKind.JPEG, name, 3, "made-up"),
        Instant.parse(addedAt));
  }
}
