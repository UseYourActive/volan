# Design guide

How every page looks and behaves, so that pages from different tickets are one application. The values are in the theme, [`src/styles.scss`](../src/styles.scss); this page says what a theme cannot say. The Android app uses the same colours: after a change of the theme, `node tools/web/theme.mjs` writes the list its test reads.

How it should look, with a drawing of every page: [the look of Volan](../../docs/design/README.md). A new or changed page keeps to its drawing.

Each rule has a check that is answered with yes or no by looking. Whoever refuses a page names the rule, for example "D5.2"; everything else is a remark. A page that breaks a rule on purpose says so next to the code: `design D5.2 exception:` and the reason.

`npm run pictures` makes a picture of every page for desktop, phone and dark mode. **Look at them before you hand in a change of a page.** Tests see that a button exists, not that it hangs over a text.

The same command lets the detector of [Impeccable](https://github.com/pbakaus/impeccable) measure these pages. Too little contrast (D2.3), too small text (D3.1), too long lines (D3.3) and cards inside cards refuse a pull request; what else it finds is a hint in `test-results/pictures/design.md`. A single place that may break one of these rules is an exception in `tools/design/rules.mjs`, with the rule of this page that allows it; `data-impeccable-ignore` in a template is refused. How it works: [quality target](../../docs/quality/0002-design-detector.md).

## D1. Who uses it, and for what

Fill this in first; everything below follows from it.

| Who | What they do | How | What follows |
| --- | --- | --- | --- |
| The owner of a car | Sees what ends soon, notes fuel or a repair | Half a minute, on a phone, often standing next to the car, in the sun or at night | What ends next is first; large buttons; dark mode is as good as light; nothing to learn |
| The same person at home | Looks at costs and the service history, adds papers | A few minutes, on a laptop | Lists show much, numbers can be compared |

- **D1.1** A page has one purpose, and its title says it. *Check:* does the `h1` name what the person came for?
- **D1.2** The main button is visible without scrolling. *Check:* look at the picture of the phone.

## D2. Colours

- **D2.1** Every colour is a role of the theme: `var(--mat-sys-…)`. *Check:* `npm run lint` finds others.
- **D2.2** Colour never carries a meaning alone; a word stands next to it. *Check:* would you understand the page in grey?
- **D2.3** Text reaches the contrast 4.5:1, a border of a field 3:1, light and dark. *Check:* the browser tests measure text.

| Role | For |
| --- | --- |
| `primary` / `on-primary` | The main button, links, the focus |
| `surface` / `on-surface` | The page and its text |
| `surface-container` | The header, the head of a table |
| `on-surface-variant` | Text that helps |
| `outline` / `outline-variant` | The border of a control / a line that only separates |
| `error` / `error-container` | Something went wrong |

## D3. Type

- **D3.1** Sizes come from the theme, for example `font: var(--mat-sys-title-small)`. No `font-size`. *Check:* `npm run lint`.
- **D3.2** Sentence case everywhere, also on buttons: "Add a car". *Check:* read them.
- **D3.3** Lines of text are at most `var(--reading)` wide. *Check:* the picture of the desktop.

| Name | For |
| --- | --- |
| `headline-medium` | The title of a page, one per page |
| `title-large` | The name of the application, the heading of a section of a page |
| `title-small` | The head of a table, the name of a value |
| `body-large` | Everything else |

## D4. Space

- **D4.1** Distances are `--space-1` to `--space-4`. What belongs together is nearer than what does not. *Check:* `npm run lint`, then half close your eyes: do you see the groups?
- **D4.2** On a phone nothing moves sideways except a wide table in its frame (`.table-frame`). *Check:* the browser tests measure it.
- **D4.3** Everything to press is at least `--touch` high. *Check:* the picture of the phone.
- **D4.4** Nothing to press or to read lies below the notch or the bar of the phone. Whatever is fixed to an edge of the window adds `--covered-top` or `--covered-bottom`; so do the texts that are there before the application runs. *Check:* the browser test `home-screen`.

## D5. Tables and lists

- **D5.1** More than five equal things are a table, not cards. *Check:* count.
- **D5.2** Numbers are on the right, with digits of equal width (`class="number"`). *Check:* look down a column.
- **D5.3** A list comes in pages with "Show more", and says how many are shown. *Check:* the test with many entries.
- **D5.4** The link of a row has a name that is understood alone: "Family car", not "Open". *Check:* read only the links.

## D6. Buttons

| Kind | When | Example |
| --- | --- | --- |
| `matButton="filled"` | The one main action | Add the car |
| `matButton="outlined"` | A second action | Archive the car, Show more |
| `matButton` | Small ones, and "no" in a question | Sign out, Keep it in the list |

- **D6.1** At most one filled button per page. *Check:* count.
- **D6.2** A button says what happens: "Archive the car", never "OK" or "Yes". *Check:* cover the text above it; is it still clear?
- **D6.3** What cannot be undone asks first (`Confirm`). The question says what is lost, and the button repeats the action. *Check:* click it.
- **D6.4** While it works, the button is switched off and stays where it is. *Check:* a slow answer in the browser test.

## D7. Forms

- **D7.1** Every field has a visible name; an example stands below it, not inside. *Check:* is the field clear when it is filled?
- **D7.2** A wrong value is explained at the field: what to write, not "invalid". *Check:* type nonsense.
- **D7.3** The button can always be pressed; pressing it shows what is missing and moves there. A button that is grey for an unknown reason helps nobody. *Check:* press it on an empty form.
- **D7.4** Nothing typed is ever lost, also after a refusal, and in a form for something new also after the sign-in ran out. *Check:* the browser test `cars`, "a new car is there again after the sign-in ran out".
- **D7.5** Enter sends the form. *Check:* the test with the keyboard.
- **D7.6** A field that may stay empty says so in its name: "Number plate (optional)", never in the text below it. *Check:* send the empty form; is every field without "(optional)" refused?

## D8. Messages

- **D8.1** An error says what happened and what to do, in the words of the person, at the place where it happened. Below stands the number for support. *Check:* could your neighbour act on it?
- **D8.2** An error stays until something else happens; it never disappears by itself. *Check:* wait.
- **D8.3** After an action the page says that it worked (`role="status"`). *Check:* use a screen reader, or read the test.

## D9. Three states, never mixed

| State | What is shown |
| --- | --- |
| Loading | `app-loading`, saying what is coming |
| Empty | One sentence that says what to do now |
| Failed | `app-problem`, with "Try again" where that helps |

- **D9.1** "There is nothing" appears only after the server said so. *Check:* the test with a slow answer.

## D10. Movement and dark mode

- **D10.1** Movement explains where something came from, or it is not there. It stops for people who asked their computer for less. *Check:* switch that on.
- **D10.2** Dark mode is no extra work, because colours are roles. *Check:* the pictures.

## Before you build a new page

1. Say in one sentence who comes here and what they want to have done when they leave.
2. Draw it as a small HTML page or as text boxes in the ticket, for the phone first, with real texts and the longest name you know.
3. Ask: what can go away? Then build it.

What makes a page look generic, and is refused: a hero with a slogan above a tool, cards inside cards, an icon before every heading, gradients and shadows without a meaning, three equal buttons side by side, and grey text on grey.
