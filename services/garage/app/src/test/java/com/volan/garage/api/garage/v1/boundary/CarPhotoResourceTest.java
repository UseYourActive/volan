package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.add;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.list;
import static com.volan.garage.testing.CarSteps.listArchived;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.open;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.PhotoSteps.MOST_BYTES;
import static com.volan.garage.testing.PhotoSteps.deletePhoto;
import static com.volan.garage.testing.PhotoSteps.openPhoto;
import static com.volan.garage.testing.PhotoSteps.putPhoto;
import static com.volan.garage.testing.Pictures.chunk;
import static com.volan.garage.testing.Pictures.jpegWith;
import static com.volan.garage.testing.Pictures.pixels;
import static com.volan.garage.testing.Pictures.pngWith;
import static com.volan.garage.testing.Pictures.segment;
import static com.volan.garage.testing.Pictures.text;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.attachment.control.AttachmentsConfig;
import com.volan.garage.bm.attachment.control.ContentPlacesBA;
import com.volan.garage.testing.CarSteps;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import com.volan.garage.testing.Pictures;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class CarPhotoResourceTest {

  private static final byte[] PNG = Pictures.png();
  private static final byte[] JPEG = Pictures.jpeg();

  @Inject Database database;
  @Inject ContentPlacesBA places;
  @Inject AttachmentsConfig config;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    car = addedCar("anna", "click-0001");
  }

  /** Stored by anna for her car. */
  private String stored(final byte[] file) {
    return putPhoto(member("anna"), car, file).statusCode(200).extract().path("photoId");
  }

  private byte[] opened() {
    return openPhoto(member("anna"), car).statusCode(200).extract().asByteArray();
  }

  private byte[] inTheTable() {
    return database.photoOf(UUID.fromString(car));
  }

  @Test
  void aTransparentPngComesBackWithTheSamePixels() {
    stored(pngWith(PNG, chunk("tEXt", "made-up secret")));

    final var answer =
        openPhoto(member("anna"), car)
            .statusCode(200)
            .header("Content-Type", is("image/png"))
            .header("X-Content-Type-Options", is("nosniff"))
            .header("Cache-Control", is("private, no-store"))
            .header(
                "Content-Disposition",
                is("attachment; filename=\"photo.png\"; filename*=UTF-8''photo.png"));

    final int[] back = pixels(answer.extract().asByteArray());
    assertThat(back).isEqualTo(pixels(PNG));
    assertThat(Arrays.stream(back).map(pixel -> pixel >>> 24).distinct().count())
        .as("different degrees of transparency")
        .isEqualTo(64);
  }

  @Test
  void aJpegComesBackAsAJpeg() {
    stored(JPEG);

    openPhoto(member("anna"), car)
        .statusCode(200)
        .header("Content-Type", is("image/jpeg"))
        .header(
            "Content-Disposition",
            is("attachment; filename=\"photo.jpg\"; filename*=UTF-8''photo.jpg"));
    assertThat(pixels(opened())).isEqualTo(pixels(JPEG));
  }

  @Test
  void positionXmpAndCommentOfAJpegAreNotInTheTable() {
    final byte[] file =
        jpegWith(
            JPEG,
            segment(0xE1, "Exif\0\0MM\0*GPSLatitude made-up"),
            segment(0xE1, "http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"),
            segment(0xFE, "made-up comment"));
    assertThat(text(file)).contains("Exif", "GPSLatitude", "xmpmeta", "made-up comment");

    stored(file);

    assertThat(text(inTheTable())).doesNotContain("Exif", "GPS", "xmpmeta", "adobe", "made-up");
    assertThat(inTheTable()).isEqualTo(JPEG);
  }

  @Test
  void positionAndTextOfAPngAreNotInTheTable() {
    final byte[] file =
        pngWith(PNG, chunk("eXIf", "MM\0*GPSLatitude made-up"), chunk("tEXt", "Comment\0made-up"));
    assertThat(text(file)).contains("eXIf", "GPSLatitude", "tEXt", "made-up");

    stored(file);

    assertThat(text(inTheTable())).doesNotContain("eXIf", "GPS", "tEXt", "made-up");
    assertThat(inTheTable()).isEqualTo(PNG);
  }

  @Test
  void aBrokenPictureAndEverythingElseIsRefused() {
    final byte[] longSegment = HexFormat.of().parseHex("ffd8ffe1ffff45786966");
    final byte[] longChunk =
        pngWith(Arrays.copyOf(PNG, 33), HexFormat.of().parseHex("7fffffff49444154"));
    for (final byte[] file :
        List.of(
            Arrays.copyOf(JPEG, JPEG.length / 2),
            Arrays.copyOf(JPEG, JPEG.length - 1),
            Arrays.copyOf(PNG, PNG.length / 2),
            Arrays.copyOf(PNG, PNG.length - 1),
            longSegment,
            longChunk,
            "%PDF-1.7 made up".getBytes(StandardCharsets.US_ASCII),
            "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.US_ASCII),
            new byte[0])) {
      putPhoto(member("anna"), car, file).statusCode(422).body("code", is("FILE_KIND_NOT_ALLOWED"));
    }
    assertThat(database.photos()).isEmpty();
  }

  @Test
  void threeMegabytesAreKeptAndOneByteMoreIsNot() {
    final byte[] most = Pictures.pngOf(MOST_BYTES);
    assertThat(most).hasSize(3 * 1024 * 1024);
    final String photo = stored(most);

    putPhoto(member("anna"), car, Pictures.pngOf(MOST_BYTES + 1))
        .statusCode(413)
        .body("code", is("TOO_LARGE"));

    assertThat(opened()).isEqualTo(most);
    open(member("anna"), car).body("photoId", is(photo));
  }

  @Test
  void aStrangerCannotTellTheCarFromOneThatDoesNotExist() {
    stored(PNG);
    final var before = database.photos();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      // Also a file that is refused: the car is asked first
      for (final byte[] file : List.of(JPEG, new byte[10])) {
        putPhoto(member("boris"), unknown, file).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      }
      openPhoto(member("boris"), unknown).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      deletePhoto(member("boris"), unknown).statusCode(404).body("code", is("CAR_NOT_FOUND"));
    }
    assertThat(database.photos()).isEqualTo(before).hasSize(1);
  }

  @Test
  void everyOperationIsClosedWithoutAToken() {
    everyOperationAnswers(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasPictures(final String role) {
    everyOperationAnswers(403, TestIdentity.token("anna", role));
  }

  private void everyOperationAnswers(final int status, final String token) {
    stored(PNG);
    final var before = database.photos();

    putPhoto(with(token), car, JPEG).statusCode(status);
    openPhoto(with(token), car).statusCode(status);
    deletePhoto(with(token), car).statusCode(status);

    assertThat(database.photos()).isEqualTo(before);
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }

  @Test
  void aCarWithoutAPictureSaysSo() {
    openPhoto(member("anna"), car).statusCode(404).body("code", is("PHOTO_NOT_FOUND"));
    open(member("anna"), car).statusCode(200).body("$", not(hasKey("photoId")));
    list(member("anna")).body("cars[0]", not(hasKey("photoId")));
  }

  @Test
  void aDeletedPictureIsGoneAndDeletingAgainIsFine() {
    stored(PNG);

    deletePhoto(member("anna"), car).statusCode(204);
    deletePhoto(member("anna"), car).statusCode(204);

    assertThat(database.photos()).isEmpty();
    openPhoto(member("anna"), car).statusCode(404).body("code", is("PHOTO_NOT_FOUND"));
    open(member("anna"), car).body("$", not(hasKey("photoId")));
  }

  @Test
  void theOtherCarsKeepTheirPictures() {
    final String other = addedCar("anna", "click-0002");
    putPhoto(member("anna"), other, JPEG).statusCode(200);
    stored(PNG);

    deletePhoto(member("anna"), car).statusCode(204);

    openPhoto(member("anna"), other).statusCode(200).header("Content-Type", is("image/jpeg"));
  }

  @Test
  void theOwnerOfAnArchivedCarSeesItsPictureAndCannotChangeIt() {
    final String photo = stored(PNG);
    archive(member("anna"), car).statusCode(200).body("photoId", is(photo));
    final var before = database.photos();

    putPhoto(member("anna"), car, JPEG).statusCode(409).body("code", is("CAR_ARCHIVED"));
    deletePhoto(member("anna"), car).statusCode(409).body("code", is("CAR_ARCHIVED"));

    assertThat(database.photos()).isEqualTo(before);
    assertThat(opened()).isEqualTo(PNG);
    listArchived(member("anna")).body("cars.photoId", contains(photo));
    restore(member("anna"), car).statusCode(204);
    stored(JPEG);
  }

  @Test
  void eachStoredPictureTakesThePlaceOfTheOneBeforeWithANewId() {
    final String first = stored(PNG);
    final String second = stored(JPEG);
    assertThat(database.photos()).hasSize(1);
    assertThat(opened()).isEqualTo(JPEG);
    open(member("anna"), car).body("photoId", is(second));

    // Also the same picture once more
    final String third = stored(JPEG);

    assertThat(List.of(first, second, third)).doesNotHaveDuplicates();
    assertThat(database.photos()).hasSize(1);
    list(member("anna")).body("cars.photoId", contains(third));
    CarSteps.change(member("anna"), car, Map.of("name", "New name"))
        .statusCode(200)
        .body("photoId", is(third));
    add(member("anna"), "click-0001", "New name", null).statusCode(201).body("photoId", is(third));
  }

  @Test
  void twoPicturesAtTheSameMomentLeaveOne() {
    final CyclicBarrier start = new CyclicBarrier(2);
    final List<String> ids;
    try (ExecutorService people = Executors.newFixedThreadPool(2)) {
      ids =
          Stream.of(PNG, JPEG)
              .map(
                  file ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return stored(file);
                          },
                          people))
              .toList()
              .stream()
              .map(CompletableFuture::join)
              .toList();
    }

    assertThat(ids).doesNotHaveDuplicates();
    assertThat(database.photos()).hasSize(1);
    final String kept = open(member("anna"), car).extract().path("photoId");
    assertThat(ids).contains(kept);
    assertThat(opened()).isEqualTo(kept.equals(ids.getFirst()) ? PNG : JPEG);
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aListOfAHundredCarsHasTheirPhotoIdsAndDoesNotReadTheContent() {
    database.insertCarsWithAPhoto("clara", 100);

    final Database.Work work =
        database.watch(
            () ->
                member("clara")
                    .get(CarSteps.CARS + "?size=100")
                    .then()
                    .statusCode(200)
                    .body("cars", hasSize(100))
                    .body("cars.photoId", everyItem(notNullValue())));

    final List<String> ofPhotos =
        work.statements().stream().filter(sql -> sql.contains("t_car_photo")).toList();
    assertThat(ofPhotos).hasSize(1);
    assertThat(ofPhotos.getFirst())
        .contains("\"photo_id\"")
        .doesNotContain("\"content\"")
        .doesNotContain("*");
  }

  @Test
  void aCarDeletedFromTheTableTakesItsPictureAlong() {
    stored(PNG);
    assertThat(database.photos()).hasSize(1);

    database.deleteCar(UUID.fromString(car));

    assertThat(database.photos()).isEmpty();
  }

  /** The secret is in a part that is kept, so it gets as far as the database. */
  @Test
  void theContentIsNeverInTheLogAlsoNotAfterAFault() {
    final String secret = "made-up-secret-of-the-garage";
    final byte[] bytes = secret.getBytes(StandardCharsets.US_ASCII);
    final byte[] file = pngWith(PNG, chunk("iCCP", bytes));
    try (LogLines log = new LogLines()) {
      final String photo = stored(file);
      assertThat(text(opened())).contains(secret);
      putPhoto(member("anna"), car, Arrays.copyOf(file, file.length - 1)).statusCode(422);
      putPhoto(member("boris"), car, file).statusCode(404);
      database.whileNoPhotoCanBeSaved(() -> putPhoto(member("anna"), car, file).statusCode(500));
      deletePhoto(member("anna"), car).statusCode(204);

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Picture " + photo, "Unexpected fault", "no_photo_can_be_saved")
          .doesNotContain(secret)
          .doesNotContain(HexFormat.of().formatHex(bytes))
          .doesNotContain(Base64.getEncoder().encodeToString(file).substring(0, 40));
    }
  }

  @Test
  void picturesShareTheFewPlacesForFilesAndGiveThemBack() {
    stored(PNG);
    final List<Runnable> taken = allPlaces();
    try {
      putPhoto(member("anna"), car, JPEG)
          .statusCode(503)
          .header("Retry-After", notNullValue())
          .body("code", is("SYSTEM_UNAVAILABLE"));
      openPhoto(member("anna"), car).statusCode(503).body("code", is("SYSTEM_UNAVAILABLE"));
    } finally {
      taken.forEach(Runnable::run);
    }

    for (int i = 0; i < config.atOnce(); i++) {
      opened();
      stored(JPEG);
      putPhoto(member("anna"), car, new byte[1]).statusCode(422);
    }
    database.whileNoPhotoCanBeSaved(() -> putPhoto(member("anna"), car, PNG).statusCode(500));
    // Each of these would wait for a missing place and then fail
    allPlaces().forEach(Runnable::run);
  }

  private List<Runnable> allPlaces() {
    return IntStream.range(0, config.atOnce()).mapToObj(_ -> places.take()).toList();
  }
}
