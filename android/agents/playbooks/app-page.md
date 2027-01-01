# Playbook: a page of the app

Open this when a ticket adds or changes a page or a shared part. How it must look is in the [design guide of the web client](../../../web/docs/design.md) and, for what differs on a phone, in [the one of the app](../../docs/design.md).

## Steps

1. Look for the same page in the web client: take its words, its order and its states.
2. Write the page as a function that gets everything it shows and a function for everything a person does. Then a test and a picture need no server.
3. Build it inside [`PageFrame`](../../app/src/main/kotlin/com/volan/app/shared/PageFrame.kt). Give it `onBack` when a page lies above it. The entries of a list go in with `items`.
4. Draw the three states with [`Loading`](../../app/src/main/kotlin/com/volan/app/shared/Loading.kt), [`Empty`](../../app/src/main/kotlin/com/volan/app/shared/Empty.kt) and [`Problem`](../../app/src/main/kotlin/com/volan/app/shared/Problem.kt), then the page itself. Before something is lost, ask with [`Confirm`](../../app/src/main/kotlin/com/volan/app/shared/Confirm.kt).
5. Data comes only through [`Calls`](../../app/src/main/kotlin/com/volan/app/api/Calls.kt). When the contract in `api-management/used` is older than the one the service offers, renew it with `node tools/local/repositories.mjs contracts` in the root folder, never by hand. A failed call is an `ApiProblem`: show its `sentence`, its `number`, and "Try again" only when `againHelps`. Whoever adds something keeps one `NewEntry` while the form is open, also when the phone is turned.
6. Every text goes into the file of its feature in both languages, for example [`values/strings_costs.xml`](../../app/src/main/res/values/strings_costs.xml) and [`values-bg/strings_costs.xml`](../../app/src/main/res/values-bg/strings_costs.xml). What several features say, and the texts of `garage/` and `signin/`, are in `strings.xml` of both folders. A number of things is a `plurals`. Days and money come from [`Words.kt`](../../app/src/main/kotlin/com/volan/app/shared/Words.kt).
7. Colours are `MaterialTheme.colorScheme`, sizes are [`Sizes`](../../app/src/main/kotlin/com/volan/app/theme/Sizes.kt). A new pair of text and background goes into `PAIRS` of [`ThemeTest`](../../app/src/test/kotlin/com/volan/app/theme/ThemeTest.kt).
8. Test what a person sees and does, each state too. [`PartsTest`](../../app/src/test/kotlin/com/volan/app/shared/PartsTest.kt) is the example.
9. Add each state to [`PicturesTest`](../../app/src/test/kotlin/com/volan/app/PicturesTest.kt) with `picture.ofPage`, with real words and the longest name you know.
10. Make the pictures and **look at them**: first light, then the large letters, then Bulgarian and dark.

## Commands

```bash
./gradlew spotlessApply                                # the usual form of the code
./gradlew testDebugUnitTest                            # all tests and all pictures, in app/build/pictures
./gradlew testDebugUnitTest --tests "*PicturesTest*"   # only the pictures
./gradlew lintDebug                                    # a missing translation, an unused text
```

In the pipeline the pictures are at the bottom of the page of the run, as `pictures-android-…`, for 7 days.

## Known mistakes

- "Nothing there" while the list still loads or after it failed.
- A text in the code. `SourcesTest` names the line. A word that nobody reads, such as a key, gets `// not shown: ` and what it is at the end of its line.
- A text only in English: lint stops with `MissingTranslation`. A text that no code uses stops it too, so add it together with its page.
- A fixed height around a text, or `maxLines`: it is cut off with large letters.
- A bar at the top with a fixed height, as Material offers it: a long title does not fit into it.
- A list written with `for` instead of `items`: every entry is drawn, also the invisible ones.
- What somebody typed kept with `remember`: it is gone when the field scrolls out of sight or the phone is turned. Keep it with `rememberSaveable` outside of the entries of `PageFrame`.
- The language of the phone used for a number: a phone in a third language shows English texts, so its numbers have to be English too. `Words.kt` does that.
- The height of a control tested with `touchBoundsInRoot`: Compose enlarges it to 48 dp, so the test is green for a row of 24 dp. Use `PartRule.assertHighEnough`.
- A late answer tested with `waitUntil { true }`: it returns before the main thread worked, so the answer never arrives. Use `PlayedVolan.letAnswersArrive`.

## Check

`./gradlew check assembleDebug`, and your own eyes on the pictures.
