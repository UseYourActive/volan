# Design guide of the app

The [design guide of the web client](../../web/docs/design.md) holds here too: the same colours, words and parts. This page says only what differs on a phone with Android. Whoever refuses a page names the rule of either guide, for example "D5.2" or "A2.1".

`./gradlew testDebugUnitTest` makes a picture of every part and page: light, dark, Bulgarian, and with letters twice as large in both languages. **Look at them, in `app/build/pictures`, before you hand in a change of a page.**

## The same thing, by its name here

| Web client | App |
| --- | --- |
| `var(--mat-sys-on-surface)` | `MaterialTheme.colorScheme.onSurface`; `ThemeTest` compares every role |
| `--space-1` to `--space-4`, `--round`, `--reading`; `Edge` is the 24 dp to the edge of the phone | [`Sizes`](../app/src/main/kotlin/com/volan/app/theme/Sizes.kt) |
| `--touch`: 40 px | `Sizes.Touch`: 48 dp, as Android asks. The buttons of Material keep it by themselves |
| `var(--mat-sys-title-small)` | `MaterialTheme.typography.titleSmall`, from [`Type`](../app/src/main/kotlin/com/volan/app/theme/Type.kt). `displayLarge`, the one large number, is always 64 sp |
| `matButton="filled"`, `"outlined"`, `matButton` | `MainButton`, `SecondButton`, `SmallButton` of [`Buttons`](../app/src/main/kotlin/com/volan/app/shared/Buttons.kt). Those of Material would have the accent and round ends; `SourcesTest` refuses them |
| A form field | `TextField` of [`Fields`](../app/src/main/kotlin/com/volan/app/shared/Fields.kt), with a `FieldLook` for its name, example and what is wrong |
| `Draft` | [`Draft`](../app/src/main/kotlin/com/volan/app/shared/Draft.kt) in a [`Place`](../app/src/main/kotlin/com/volan/app/shared/Place.kt), also for something that exists |
| `app-list-field`, `mat-select`, the `details` "More" | `ListField`, `ChoiceField` and `More` of [`Fields`](../app/src/main/kotlin/com/volan/app/shared/Fields.kt). An open list stands below its field and moves the next ones down |
| `headline-medium` for the `h1` | [`PageFrame`](../app/src/main/kotlin/com/volan/app/shared/PageFrame.kt) |
| `app-loading`, `app-problem`, `Confirm` | [`Loading`](../app/src/main/kotlin/com/volan/app/shared/Loading.kt), [`Problem`](../app/src/main/kotlin/com/volan/app/shared/Problem.kt), [`Confirm`](../app/src/main/kotlin/com/volan/app/shared/Confirm.kt) |
| One sentence for an empty list | [`Empty`](../app/src/main/kotlin/com/volan/app/shared/Empty.kt), with the button that fills it |
| `border-inline-start: var(--line-of-urgent)` and the large number | `urgentMark`, `LargeNumber` and `YearAhead` of [`Urgent`](../app/src/main/kotlin/com/volan/app/shared/Urgent.kt) |
| A row with a fine line | [`ListRow` and `Sides`](../app/src/main/kotlin/com/volan/app/shared/Rows.kt), in a `PageFrame` with `rows = true` |
| `Language.money` | [`money`](../app/src/main/kotlin/com/volan/app/shared/Words.kt), and `untilTheEnd` for days |
| The choice of the language in the page | The settings of Android: Apps → Volan → Language, from Android 13 on. Android 12 only knows the language of the phone |

## A1. The way back

- **A1.1** The back gesture does the same as the arrow at the top. *Check:* do both.
- **A1.2** A question on the screen closes first, and closing means "no". *Check:* the gesture on a question.
- **A1.3** The first page has no arrow. *Check:* the picture.

## A2. The edges of the screen

- **A2.1** Nothing to read or press lies under the notch, the bars of Android or the keyboard; `PageFrame` keeps that room. *Check:* no page asks for `WindowInsets` itself.
- **A2.2** The field in which somebody writes stays visible above the keyboard. *Check:* write into the last field on a phone.

## A3. Large letters

- **A3.1** With letters twice as large no text is cut off: no fixed height around a text, no `maxLines`. *Check:* the pictures ending in `-large`; their test fails for a text that is cut off.
- **A3.2** The title scrolls with the page, because a fixed one would take half of the phone. *Check:* the same pictures.

## A4. Colours of the phone

- **A4.1** Colours never come from the wallpaper. *Check:* `SourcesTest`.
- **A4.2** Only `MainButton` and the parts of `Urgent.kt` take the accent by themselves. Another place that D2.4 allows gets a part of its own in `shared/`, and `SourcesTest` names its file. *Check:* `SourcesTest`.

## A5. Letters

- **A5.1** Sofia Sans is part of the app, in `app/src/main/res/font`: the unchanged variable files of [Google Fonts](https://github.com/google/fonts/tree/main/ofl/sofiasans), version 4.101, under the SIL Open Font License, whose text is in `app/src/main/assets`. Neither the letters of the phone nor downloaded ones. *Check:* `LettersTest`.
