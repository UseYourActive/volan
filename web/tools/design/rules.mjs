// What we think of every rule of the design detector (Impeccable), and the single places where a rule may be broken.
//   block  a finding refuses the pull request
//   hint   a finding stands in the summary of the job, for the designer and the builder
//   off    not shown, because it does not fit this client
// A test compares this list with the rules of the installed detector, so an update brings no rule nobody judged.

/** @type {Record<string, ['block' | 'hint' | 'off', string]>} */
export const RULES = {
  // The four faults that refuse a pull request; e2e/design.spec.ts plants each of them.
  // e2e/overlooked.ts adds the places that the detector passes over because of a name, a role or the kind of element
  'low-contrast': ['block', 'D2.3: text reaches 4.5:1, large text 3:1, in light and in dark'],
  'tiny-text': ['block', 'D3.1: sizes come from the theme, and no text of more than 20 characters is below 12 px'],
  'undersized-ui-text': ['block', 'D3.1: the same fault as tiny-text, for links, buttons, labels and other short texts: below 11 px'],
  'nested-cards': ['block', 'The end of the design guide refuses cards inside cards'],
  'line-length': ['block', 'D3.3: lines of text are at most var(--reading) wide'],

  // Can be a real fault, but somebody has to look
  'text-overflow': ['hint', 'D4.2 is measured by looksRight for the page; inside a box somebody has to look'],
  'text-occlusion': ['hint', 'A dialog covers the page behind it on purpose'],
  'content-hidden-at-rest': ['hint', 'The browser tests wait for what a person sees, so they notice it too'],
  'script-error': ['hint', 'Every browser test already fails at an error of a script'],
  'broken-image': ['hint', 'The client has no images yet; judge it again with the first ones'],
  'skipped-heading': ['hint', 'axe looks at the order of headings in every browser test'],
  'body-text-viewport-edge': ['hint', 'D4.1 gives the distance to the edge; texts in a dialog are measured differently'],
  'cramped-padding': ['hint', 'D4.1 gives the distances; the parts of Angular Material have their own'],
  'edge-flush-cards': ['hint', 'D4.2 allows a wide table that moves in its frame'],
  'clipped-overflow-container': ['hint', 'Angular Material cuts off its own effects on purpose'],
  'hover-layout-shift': ['hint', 'D6.4: a button stays where it is; the detector looks only at some controls'],
  'first-viewport-column-overflow': ['hint', 'There are no columns yet; a page with a map may get some'],
  'gray-on-color': ['hint', 'low-contrast already refuses what cannot be read'],
  'tight-leading': ['hint', 'The lines come from the theme; a heading is set tighter than text'],
  'heading-rhythm': ['hint', 'D4.1: what belongs together is nearer; that needs a look at the groups'],
  'justified-text': ['hint', 'No rule of the guide yet'],
  'all-caps-body': ['hint', 'D3.2 wants sentence case, but a number plate is written in capitals'],
  'wide-tracking': ['hint', 'The spaces between letters come from the theme'],
  'unbalanced-heading': ['hint', 'The name of a car is written by its owner and can be long'],
  'repeated-container-text': ['hint', 'Cars and papers can have the same name'],
  'flat-type-hierarchy': ['hint', 'The sizes come from the theme; judge it again when the owner has chosen a look'],
  'monotonous-spacing': ['hint', 'The theme has four distances on purpose; the designer sees whether the groups are clear'],
  'overused-font': ['hint', 'The type follows when the owner has chosen a look'],
  'ai-color-palette': ['hint', 'The colours follow when the owner has chosen a look'],
  'cream-palette': ['hint', 'The colours follow when the owner has chosen a look'],
  'side-tab': ['hint', 'Decoration without a meaning; the designer decides'],
  'border-accent-on-rounded': ['hint', 'Decoration without a meaning; the designer decides'],
  'gradient-text': ['hint', 'The end of the design guide refuses gradients without a meaning; the designer decides'],
  'dark-glow': ['hint', 'The end of the design guide refuses shadows without a meaning; the designer decides'],
  'radial-halo': ['hint', 'The end of the design guide refuses gradients without a meaning; the designer decides'],
  'radial-spotlight-glow': ['hint', 'The end of the design guide refuses gradients without a meaning; the designer decides'],
  'repeating-stripes-gradient': ['hint', 'The end of the design guide refuses gradients without a meaning; the designer decides'],
  'codex-grid-background': ['hint', 'The end of the design guide refuses gradients without a meaning; a map may have a grid'],
  'gpt-thin-border-wide-shadow': ['hint', 'The end of the design guide refuses shadows without a meaning; the designer decides'],
  'hard-offset-shadow': ['hint', 'The end of the design guide refuses shadows without a meaning; the designer decides'],
  'icon-tile-stack': ['hint', 'The end of the design guide refuses an icon before every heading; the designer decides'],
  'bounce-easing': ['hint', 'D10.1; today only the turning circle of Angular Material has such a movement'],
  'pulsing-dot': ['hint', 'D10.1; a live position on the map may have a reason to pulse'],
  'blinking-cursor': ['hint', 'D10.1: movement explains something, or it is not there'],
  marquee: ['hint', 'D10.1: movement explains something, or it is not there'],
  'oversized-h1': ['hint', 'The size of a title comes from the theme; a long name of a car is no slogan'],
  'extreme-negative-tracking': ['hint', 'The spaces between letters come from the theme'],
  'italic-serif-display': ['hint', 'The type follows when the owner has chosen a look'],
  'hero-eyebrow-chip': ['hint', 'The end of the design guide refuses a hero above a tool; the designer decides'],
  'kicker-above-heading': ['hint', 'D1.1: the title says what the page is for; the designer decides'],
  'numbered-section-labels': ['hint', 'No rule of the guide yet; the designer decides'],
  'organic-clip-path': ['hint', 'The client has no such shape; the designer decides'],
  'buried-raster': ['hint', 'The client has no images yet; judge it again with the first ones'],
  'shape-assembled-illustration': ['hint', 'The client has no illustration; the designer decides'],
  'marketing-buzzword': ['hint', 'D8.1 wants the words of the person; the rule knows only English'],
  'aphoristic-cadence': ['hint', 'D8.1 wants the words of the person; the rule knows only English'],
  'theater-slop-phrase': ['hint', 'D8.1 wants the words of the person; the rule knows only English'],

  straggler: ['off', 'One word alone on the last line depends on the language and the width of the phone, and is no fault'],
  'em-dash-overuse': ['off', 'Counts dashes of long articles; the client has only short texts, and its title has a dash'],
  'design-system-font': ['off', 'Compares with a DESIGN.md of Impeccable, which we do not have; npm run lint keeps the theme'],
  'design-system-color': ['off', 'Compares with a DESIGN.md of Impeccable, which we do not have; npm run lint keeps the theme'],
  'design-system-radius': ['off', 'Compares with a DESIGN.md of Impeccable, which we do not have; npm run lint keeps the theme'],
  'design-system-font-size': ['off', 'Compares with a DESIGN.md of Impeccable, which we do not have; npm run lint keeps the theme'],
};

/**
 * Single places that may break a rule, each with:
 *   rule    the rule of the detector
 *   page    the name of the picture, as in e2e/pictures.spec.ts
 *   place   the selector, as the report prints it
 *   design  the rule of docs/design.md that allows it, for example D3.3
 *   reason  why it is right there
 * This is the only place for one: an element that hides itself from the detector (data-impeccable-ignore) fails the check.
 * An exception that nothing needs any more fails the check, so this list never holds old ones.
 * @type {{ rule: string, page: string, place: string, design: string, reason: string }[]}
 */
export const EXCEPTIONS = [];
