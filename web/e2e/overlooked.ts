import type { Page } from '@playwright/test';
import type { Finding } from './design';

/**
 * The detector guesses from names and roles what a text is for: "postcode" counts as program code, "legal" as small
 * print, inside a dialog it looks for no cards, and it reads no value of a form field. So a name could switch a blocking
 * rule off. This measures the same faults without any guess, and returns those the detector did not name.
 */
export const overlooked = (page: Page, found: Finding[]): Promise<Finding[]> =>
  page.evaluate((known) => {
    const RUNNING_TEXT = 20; // more characters than this are read, fewer are a label
    const LONGEST_LINE = 80;
    const CONTROL = 'a, button, input, select, textarea, label, [role="button"], [role="option"], [role="combobox"]';
    const OVERLAY = 'dialog, [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]';
    const NO_CARD = `input, select, textarea, ${OVERLAY}, .mat-mdc-dialog-surface, td, th, tr`;
    const CONTENT = 'h1, h2, h3, h4, h5, h6, [role="heading"], p, ul, ol, dl, table';

    const findings: Finding[] = [];
    const everything = [...document.body.querySelectorAll('*')];
    const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

    /** The way to an element, the same in every run, so that an exception can name it. */
    const placeOf = (element: Element): string => {
      if (element.id && !/\d/.test(element.id)) return `#${CSS.escape(element.id)}`;
      const parent = element.parentElement;
      const tag = element.localName;
      if (!parent || element === document.body) return tag;
      const alike = [...parent.children].filter((child) => child.localName === tag);
      const self = alike.length > 1 ? `${tag}:nth-of-type(${alike.indexOf(element) + 1})` : tag;
      return `${placeOf(parent)} > ${self}`;
    };
    const named = (rules: string[], element: Element) =>
      known.some(({ antipattern, selector }) => {
        try {
          return rules.includes(antipattern) && !!selector && element.matches(selector);
        } catch {
          return false; // a place that is no selector: better named twice than not at all
        }
      });
    const report = (antipattern: string, element: Element, snippet: string) =>
      findings.push({ antipattern, name: 'Measured by e2e/overlooked.ts', snippet, selector: placeOf(element) });

    /** Something a person sees: not the texts that are only there for a screen reader, squeezed into one pixel. */
    const isSeen = (element: Element): boolean => {
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      for (let e: Element | null = element; e; e = e.parentElement) {
        const { width, height } = e.getBoundingClientRect();
        if ((width <= 1 || height <= 1) && getComputedStyle(e).overflow !== 'visible') return false;
      }
      const { width, height } = element.getBoundingClientRect();
      return width > 1 && height > 1;
    };
    const blockOf = (element: Element): Element =>
      /^(inline|contents)$/.test(getComputedStyle(element).display) && element.parentElement
        ? blockOf(element.parentElement)
        : element;
    const ownText = (element: Element): string => {
      if (element instanceof HTMLSelectElement) return element.selectedOptions[0]?.text ?? '';
      if (element instanceof HTMLTextAreaElement) return element.value || element.placeholder;
      if (element instanceof HTMLInputElement)
        return /^(checkbox|radio|range|color|file|image)$/.test(element.type)
          ? ''
          : element.value || element.placeholder || (/^(date|time|month|week)/.test(element.type) ? element.type : '');
      return [...element.childNodes].map((node) => (node instanceof Text ? node.data : '')).join(' ');
    };

    const texts = everything.filter((e) => /[\p{L}\p{N}]/u.test(ownText(e)) && isSeen(e));
    for (const element of texts) {
      const size = parseFloat(getComputedStyle(element).fontSize);
      const isRunning =
        Math.max(tidy(ownText(element)).length, tidy(blockOf(element).textContent).length) > RUNNING_TEXT;
      if (size < (isRunning ? 12 : 11) && !named(['tiny-text', 'undersized-ui-text'], element))
        report(
          isRunning ? 'tiny-text' : 'undersized-ui-text',
          element,
          `${size}px: ${tidy(ownText(element)).slice(0, 60)}`,
        );
    }

    type Colour = [red: number, green: number, blue: number, alpha: number];
    const colours = new Map<string, Colour>();
    const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
      willReadFrequently: true,
    })!;
    /** The browser itself turns every way to write a colour into numbers, oklch() and color-mix() too. */
    const colourOf = (css: string): Colour => {
      const known = colours.get(css);
      if (known) return known;
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = css;
      pixel.fillRect(0, 0, 1, 1);
      const [red = 0, green = 0, blue = 0, alpha = 0] = pixel.getImageData(0, 0, 1, 1).data;
      const colour: Colour = [red, green, blue, alpha / 255];
      colours.set(css, colour);
      return colour;
    };
    const over = (front: Colour, back: Colour): Colour => {
      const alpha = front[3] + back[3] * (1 - front[3]);
      const mix = (i: 0 | 1 | 2) => (alpha ? (front[i] * front[3] + back[i] * back[3] * (1 - front[3])) / alpha : 0);
      return [mix(0), mix(1), mix(2), alpha];
    };
    const luminance = (colour: Colour): number => {
      const [red = 0, green = 0, blue = 0] = colour.map((part) =>
        part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    /** What WCAG exempts: a control that is switched off, and the label of one. */
    const isSwitchedOff = (element: Element): boolean =>
      !!element.closest(':disabled, [aria-disabled="true"]') ||
      !!element.closest('label')?.control?.matches(':disabled');
    /** The contrast of a text on the colours behind it; nothing when only a picture of the page could tell. */
    const contrastOf = (element: Element): number | undefined => {
      const isPlaceholder =
        (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) &&
        !element.value &&
        !!element.placeholder;
      const style = getComputedStyle(element, isPlaceholder ? '::placeholder' : null);
      if (style.backgroundClip === 'text' || element instanceof SVGElement) return undefined;
      let text = colourOf(style.webkitTextFillColor);
      if (isPlaceholder) text = [text[0], text[1], text[2], text[3] * parseFloat(style.opacity)];
      if (isPlaceholder && !text[3]) return undefined; // Angular Material hides it below the label
      let behind: Colour = [0, 0, 0, 0];
      for (let e: Element | null = element; e; e = e.parentElement) {
        const { backgroundColor, backgroundImage, opacity } = getComputedStyle(e);
        if (backgroundImage !== 'none' && behind[3] < 1) return undefined;
        const colour = colourOf(backgroundColor);
        const faded = (c: Colour): Colour => [c[0], c[1], c[2], c[3] * parseFloat(opacity)];
        text = faded(over(text, colour));
        behind = faded(over(behind, colour));
      }
      const isDark =
        getComputedStyle(document.documentElement).colorScheme.includes('dark') &&
        matchMedia('(prefers-color-scheme: dark)').matches;
      const page: Colour = isDark ? [18, 18, 18, 1] : [255, 255, 255, 1];
      const [one, other] = [luminance(over(text, page)), luminance(over(behind, page))];
      return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
    };
    for (const element of texts) {
      if (isSwitchedOff(element) || named(['low-contrast'], element)) continue;
      const contrast = contrastOf(element);
      const { fontSize, fontWeight } = getComputedStyle(element);
      const isLarge = parseFloat(fontSize) >= (parseFloat(fontWeight) >= 700 ? 18.66 : 24);
      const least = isLarge ? 3 : 4.5;
      if (contrast !== undefined && contrast < least)
        report(
          'low-contrast',
          element,
          `${contrast.toFixed(2)}:1 instead of ${least}:1: ${tidy(ownText(element)).slice(0, 60)}`,
        );
    }

    for (const block of new Set(texts.map(blockOf))) {
      if (block.textContent.length <= 2 * LONGEST_LINE || named(['line-length'], block)) continue;
      const lines = new Map<number, number>();
      const range = document.createRange();
      for (const element of texts.filter((e) => blockOf(e) === block)) {
        for (const node of element.childNodes) {
          if (!(node instanceof Text)) continue;
          for (let i = 0; i < node.length; i++) {
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const shown = range.getBoundingClientRect();
            const line = Math.round(shown.bottom);
            if (shown.width) lines.set(line, (lines.get(line) ?? 0) + 1);
          }
        }
      }
      const long = [...lines.values()].filter((characters) => characters > LONGEST_LINE);
      if (long.length > 1 && ![...block.querySelectorAll('*')].some((e) => named(['line-length'], e)))
        report('line-length', block, `${long.length} lines of up to ${Math.max(...long)} characters`);
    }

    /** A link or a button around a heading, a paragraph or texts below each other is a card that can be pressed. */
    const holdsContent = (element: Element): boolean => {
      const inside = texts.filter((e) => element.contains(e));
      const places = [...new Set(inside.map(blockOf))].map((block) => block.getBoundingClientRect());
      return (
        [...element.querySelectorAll(CONTENT)].some(isSeen) ||
        places.some((upper) => places.some((lower) => lower.top >= upper.bottom))
      );
    };
    /** A frame all around, or a shadow, around something to read. A plain control or a cell of a table is no card. */
    const isCard = (element: Element): boolean => {
      if (element.matches(NO_CARD) || (element.matches(CONTROL) && !holdsContent(element))) return false;
      const style = getComputedStyle(element);
      const isFramed = (['Top', 'Right', 'Bottom', 'Left'] as const).every(
        (side) =>
          parseFloat(style[`border${side}Width`]) > 0 &&
          !/^(transparent|rgba\(.*, 0\))$/.test(style[`border${side}Color`]),
      );
      const { width, height } = element.getBoundingClientRect();
      const isLarge = width >= 80 && height >= 40; // smaller ones are a mark or a number, not a card
      return (isFramed || style.boxShadow !== 'none') && isLarge && !!tidy(element.textContent) && isSeen(element);
    };
    const cards = new Set(everything.filter(isCard));
    for (const inner of cards) {
      let outer = inner.parentElement;
      // What lies over the page is not inside the card that opened it
      while (outer && !cards.has(outer)) outer = outer.matches(OVERLAY) ? null : outer.parentElement;
      if (outer && ![inner, outer].some((card) => named(['nested-cards'], card)))
        report('nested-cards', inner, `a card inside ${placeOf(outer)}`);
    }
    return findings;
  }, found);
