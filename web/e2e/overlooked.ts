import type { Page } from '@playwright/test';
import type { Finding } from './design';

/**
 * The detector guesses from names and roles what a text is for: "postcode" counts as program code, "legal" as small
 * print, and inside a dialog it looks for no cards. So a name could switch a blocking rule off. This measures the same
 * faults without any guess, and returns those the detector did not name.
 */
export const overlooked = (page: Page, found: Finding[]): Promise<Finding[]> =>
  page.evaluate((known) => {
    const RUNNING_TEXT = 20; // more characters than this are read, fewer are a label
    const LONGEST_LINE = 80;
    const CONTROL = 'a, button, input, select, textarea, label, [role="button"], [role="option"], [role="combobox"]';
    const OVERLAY = 'dialog, [role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]';
    const NO_CARD = `${CONTROL}, ${OVERLAY}, .mat-mdc-dialog-surface, td, th, tr`;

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
          : element.value || element.placeholder;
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

    /** A frame all around, or a shadow, around something to read. A frame of a control or of a cell is no card. */
    const isCard = (element: Element): boolean => {
      if (element.matches(NO_CARD) || element.closest(CONTROL)) return false;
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
