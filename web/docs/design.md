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

### The frame

Every page stands in the same frame, [`menu.ts`](../src/app/menu.ts):

| Window | Where the menu is | Language, person, signing out |
| --- | --- | --- |
| 840 px and wider | At the left, `--menu` wide, with the name above | At its bottom, always visible |
| Narrower | A bar at the bottom, `--bar` high, above the bar of the phone; the name stands above the page and scrolls away | Behind the button "Account" |

When the window becomes wide while "Account" is open, for example because the phone is turned, `menu.ts` closes it: the browser would keep it above the menu.

- **D1.3** The menu shows only pages that exist. A new page adds one line to `PAGES` in `menu.ts`: address, name and icon. Each name, and "Account" beside them, stands on one line inside its entry at 320 px, in every language; a name that does not fit gets a shorter one. *Check:* does every entry lead somewhere? The browser test `menu` measures the names. Beside "What ends next" stands the number of open reminders, on a phone beside its picture: a plain number without a coloured circle, and a word for screen readers.
- **D1.4** The chosen entry has a line beside or above it and `aria-current`, never only another colour. *Check:* the browser test `menu`.
- **D1.5** Whatever is fixed to the bottom of the window, or scrolls there, adds `--bar` to `--covered-bottom`. `--bar` is zero where there is no bar. *Check:* the browser tests `menu` and `home-screen`.

Without a sign-in there is no menu. The page shows the language, the name, one sentence, one button, the help [`app-home-screen-help`](../src/app/home-screen-help.ts) for putting Volan on the home screen, and the [drawn car](../src/app/car-picture.ts), which belongs to nobody. The help is absent when Volan was opened from the home screen. The sentence also says why somebody was refused or signed out. In place of a car that is not there stands its outline, [`app-car-outline`](../src/app/shared/car-outline.ts), only after the service has answered (D9.1). The same outline stands on the page of a car, as long as the client cannot show a photo of it.

## D2. Colours

- **D2.1** Every colour is a role of the theme: `var(--mat-sys-…)`. *Check:* `npm run lint` finds others.
- **D2.2** Colour never carries a meaning alone; a word stands next to it. *Check:* would you understand the page in grey?
- **D2.3** Text reaches the contrast 4.5:1, text from 24 px on and a border of a field 3:1, light and dark. *Check:* the browser tests measure text, `theme.test.mjs` the roles.
- **D2.4** The accent, `primary`, is only for what ends soon or has ended, for the main button of a page and for the plus button. A link, the focus, a chosen entry, a tick and a bar that moves have the colour of text. *Check:* `looksRight` finds every other place.
- **D2.5** The accent is a text only from 24 px on; below that it has too little contrast. Small text beside it has the colour of text, with a mark in the accent: `border-inline-start: var(--line-of-urgent)`. *Check:* `looksRight`.
- **D2.6** An error is not the accent: it is `error`, always beside a word that says what is wrong. *Check:* the picture of a wrong form.

| Role | For |
| --- | --- |
| `primary` / `on-primary` | The accent: only what D2.4 names |
| `surface` / `on-surface` | The page with its menu, and its text; also links and the focus |
| `surface-container` | What is a little apart from the page: the list of a choice |
| `on-surface-variant` | Text that helps |
| `outline` / `outline-variant` | The border of a control / a line that only separates |
| `error` / `error-container` | Something went wrong |

## D3. Type

- **D3.1** Sizes come from the theme, for example `font: var(--mat-sys-title-small)`. No `font-size`. Nothing is smaller than 14 px, also not the name above a field. *Check:* `npm run lint`; `looksRight` measures every text.
- **D3.2** Sentence case everywhere, also on buttons: "Add a car". *Check:* read them.
- **D3.3** Lines of text are at most `var(--reading)` wide. *Check:* the picture of the desktop.

- **D3.4** Every text is in Sofia Sans, also a plain `<button>` or `<select>`, which would take the letters of the computer. *Check:* `looksRight`.
- **D3.5** At most one large number per page: what matters most there. *Check:* count.

| Name | Size | For |
| --- | --- | --- |
| `display-large` | 64 to 88 px | The one large number, in Sofia Sans Semi Condensed |
| `display-medium` | 45 px | The name on the page for signing in |
| `headline-medium` | 28 px | The title of a page, one per page |
| `title-large` | 22 px | The name of the application, the heading of a section of a page |
| `body-large` | 16 px | Everything else |
| `title-small`, `label-large` | 14 px | The head of a table, a button; the name of a value |
| `body-small` | 14 px | The text below a field |

The letters are files of the client in [`src/fonts`](../src/fonts), with their [licence](../public/sofia-sans-licence.txt), and are never asked of another server. They are the unchanged variable files of the packages `@fontsource-variable/sofia-sans` and `@fontsource-variable/sofia-sans-semi-condensed` 6.0.1: `latin`, `latin-ext` (not for the large number) and `cyrillic`, upright. A browser loads only the files whose letters are on the page. The theme gives all digits the same width.

## D4. Space

- **D4.1** Distances are `--space-1` to `--space-4`, all steps of 4 px; the edge of a phone is `--space-3`, 24 px. What belongs together is nearer than what does not. *Check:* `npm run lint`, then half close your eyes: do you see the groups?
- **D4.2** On a phone nothing moves sideways except a wide table in its frame (`.table-frame`). *Check:* the browser tests measure it.
- **D4.3** Everything to press is at least `--touch` high. *Check:* the picture of the phone.
- **D4.4** Nothing to press or to read lies below the notch or the bar of the phone. Whatever is fixed to an edge of the window adds `--covered-top` or `--covered-bottom`; so do the texts that are there before the application runs. *Check:* the browser test `home-screen`.
- **D4.5** Fine lines separate, not cards: `var(--line)` between rows and sections, and no frame around them. No shadow, no gradient, and no filled bar at the top. *Check:* the pictures.
- **D4.6** Every corner is `var(--round)`, 4 px. *Check:* the pictures.

## D5. Tables and lists

- **D5.1** More than five equal things are a table, not cards. *Check:* count.
- **D5.2** Numbers are on the right (`class="number"`); the theme gives digits equal width. *Check:* look down a column.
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
- **D6.5** Every button, link and checkbox shows the focus of the keyboard with the ring of the theme: 3 px wide, 2 px away, in the colour of text. An entry of the bar on a phone has it inside. Whatever cuts off its content, such as the panel "Account", leaves 5 px around them. The fields of Material to type or choose in have a thicker border of their own instead. *Check:* the browser test `focus`; for a new control, press Tab until it has the focus.

## D7. Forms

- **D7.1** Every field has a visible name; an example stands below it, not inside. *Check:* is the field clear when it is filled?
- **D7.2** A wrong value is explained at the field: what to write, not "invalid". *Check:* type nonsense.
- **D7.3** The button can always be pressed; pressing it shows what is missing and moves there. A button that is grey for an unknown reason helps nobody. *Check:* press it on an empty form.
- **D7.4** Nothing typed is ever lost, also after a refusal, and in a form for something new also after the sign-in ran out. *Check:* the browser test `cars`, "a new car is there again after the sign-in ran out".
- **D7.5** Enter sends the form. *Check:* the test with the keyboard.
- **D7.6** A field that may stay empty says so in its name: "Number plate (optional)", never in the text below it. *Check:* send the empty form; is every field without "(optional)" refused?
- **D7.7** A new form shows at most five fields. What is seldom needed stands behind "More", a `details` below them, which is open when something in it is filled, and opens when something in it is wrong. The forms of all four kinds of papers have it. Days that were worked out do not open it: those of an insurance and of a tax also stand in a sentence above it. *Check:* count; then send a wrong value from behind it.
- **D7.8** Up to six choices that decide about other fields are buttons that are all visible, `app-choice-field`: for the keyboard a group of radio buttons, the chosen one filled with the colour of text. Longer lists are a `mat-select`, and very long ones follow D7.10. *Check:* the arrow keys move the choice.
- **D7.9** What the application works out stands in a field that can be changed, and a value typed there is not replaced. When it cannot be worked out, a sentence says so and the field is typed by hand. While it is worked out, the field does not show the value of an earlier choice, and a sentence says so when it takes longer than a moment. In something stored, a value that differs from its own proposal counts as typed. When a choice is changed and that comparison does not work, the stored value stays and a sentence asks to check it. *Check:* the browser test `papers`.
- **D7.10** A list that is too long to look through is searched by typing: `app-list-field`, so far for make and model. Capitals, marks on letters, spaces and hyphens do not count, and what begins with the typed text comes first. Nothing is chosen in advance: the arrow keys go to an entry, and Enter chooses it without sending the form. A text that is exactly one entry counts as chosen when the field is left; any other is explained there. A field that waits for another one is off, says which one comes first, is still reached with the Tab key, and its name reaches the contrast of D2.3. When the list cannot be loaded, the field says so with "Try again", and the rest of the form can be saved. The insurer is no such list: that field takes any text, only offers names while somebody types, and is a plain text field without them. *Check:* the browser test `cars`; then choose with the keyboard alone.
- **D7.11** The button that sends a form stays where it is while it is pressed: `appSteadyPress` keeps the focus in the field until the click. Otherwise the field explains at the press what is wrong with it, the page grows, and the click is lost. *Check:* the browser test `press`.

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
