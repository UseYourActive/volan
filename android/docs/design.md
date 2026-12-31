# Design guide of the app

The [design guide of the web client](../../web/docs/design.md) holds here too: the same colours, words and parts. This page says only what differs on a phone with Android. Whoever refuses a page names the rule of either guide, for example "D5.2" or "A2.1".

`./gradlew testDebugUnitTest` makes a picture of every part and page: light, dark, Bulgarian, and with letters twice as large in both languages. **Look at them, in `app/build/pictures`, before you hand in a change of a page.**

## The same thing, by its name here

| Web client | App |
| --- | --- |
| `var(--mat-sys-on-surface)` | `MaterialTheme.colorScheme.onSurface`; `ThemeTest` compares every role |
| `--space-1` to `--space-4`, `--round`, `--reading` | [`Sizes`](../app/src/main/kotlin/com/volan/app/theme/Sizes.kt) |
| `--touch`: 40 px | `Sizes.Touch`: 48 dp, as Android asks. The buttons of Material keep it by themselves |
| `headline-medium` for the `h1` | [`PageFrame`](../app/src/main/kotlin/com/volan/app/shared/PageFrame.kt) |
| `app-loading`, `app-problem`, `Confirm` | [`Loading`](../app/src/main/kotlin/com/volan/app/shared/Loading.kt), [`Problem`](../app/src/main/kotlin/com/volan/app/shared/Problem.kt), [`Confirm`](../app/src/main/kotlin/com/volan/app/shared/Confirm.kt) |
| One sentence for an empty list | [`Empty`](../app/src/main/kotlin/com/volan/app/shared/Empty.kt), with the button that fills it |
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
