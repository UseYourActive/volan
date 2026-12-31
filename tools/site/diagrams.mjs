// Diagrams in the documents: a code block marked `mermaid` becomes a component that draws it on the site. Started as a
// program, this draws every diagram of the repository in Chrome and names those that mermaid refuses.
// Usage: node tools/site/diagrams.mjs       Exit: 0 all draw, 1 one does not or none was found, 2 could not look
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const isDiagram = (info) => /^mermaid$/i.test(info.trim().split(/\s+/)[0]);

/** For VitePress: draws the blocks marked `mermaid` with .vitepress/theme/MermaidDiagram.vue. */
export function diagramsAsComponents(md) {
  const before = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, index, ...rest) => {
    const { info, content } = tokens[index];
    return isDiagram(info) ? `<MermaidDiagram code="${encodeURIComponent(content)}" />\n` : before(tokens, index, ...rest);
  };
}

/** What may stand before a block in a list or a quote. */
const OPENS = /^((?:[\s>]|[-*+]\s|\d+[.)]\s)*)(`{3,}|~{3,})(.*)$/;

/** @returns {{ line: number, code: string }[]} the diagrams of a document; `line` is where the block begins */
export function diagramsIn(text) {
  const found = [];
  let block = null;
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!block) {
      const [, before, fence, info] = OPENS.exec(line) ?? [];
      if (!fence || (fence[0] === '`' && info.includes('`'))) continue;
      block = { line: index + 1, fence, quoted: before.includes('>'), diagram: isDiagram(info), lines: [] };
      if (block.diagram) found.push(block);
      continue;
    }
    const inside = block.quoted ? line.replace(/^[\s>]*>\s?/, '') : line;
    const end = inside.trim();
    if (end.length >= block.fence.length && end === block.fence[0].repeat(end.length)) block = null;
    else block.lines.push(inside);
  }
  return found.map(({ line, lines }) => ({ line, code: lines.join('\n') }));
}

/** Mermaid must refuse this one, or the check would find nothing in the others either. */
export const WRONG = 'flowchart LR\n  a[never closed --> b';

/**
 * @param {{ file: string, line: number, code: string }[]} diagrams
 * @param {(code: string) => Promise<string | null>} draw answers what mermaid says against the diagram, or null
 * @returns {Promise<{ exit: number, text: string }>}
 */
export async function lookAt(diagrams, draw) {
  if (!diagrams.length) return { exit: 1, text: 'No diagram found, so nothing was checked' };
  if (await draw(WRONG) === null) return { exit: 1, text: 'Mermaid accepted the wrong diagram of this check, so it would not notice a broken one' };
  const broken = [];
  for (const { file, line, code } of diagrams) {
    const problem = await draw(code);
    if (problem !== null) broken.push(`${file}:${line} cannot be drawn: ${problem}`);
  }
  const looked = `Looked at ${diagrams.length} diagrams in ${new Set(diagrams.map((d) => d.file)).size} files`;
  return { exit: broken.length ? 1 : 0, text: [...broken, `${looked}, ${broken.length || 'none'} broken`].join('\n') };
}

/** Also new files that are not in Git yet, so that an author can look before the commit. */
function diagramsOfRepository() {
  const names = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '*.md'], { encoding: 'utf8' });
  return names.split('\0').filter((file) => file && existsSync(file))
    .flatMap((file) => diagramsIn(readFileSync(file, 'utf8')).map((diagram) => ({ file, ...diagram })));
}

async function openChrome() {
  // Only here: the tests of the tools run without `npm ci`
  const { chromium } = await import('playwright');
  return chromium.launch({ channel: 'chrome' });
}

async function main() {
  process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
  let browser;
  try {
    browser = await openChrome();
  } catch (error) {
    const missing = /'chrome' is not found/.test(error.message);
    console.error(`Could not look at the diagrams: ${missing ? 'Chrome is missing on this computer' : error.message}`);
    return 2;
  }
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><title>Diagrams</title><div id="scratch"></div>');
    await page.addScriptTag({ path: 'node_modules/mermaid/dist/mermaid.min.js' });
    await page.evaluate(() => globalThis.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true }));
    let turn = 0;
    const draw = (code) => page.evaluate(async ([id, text]) => {
      try {
        await globalThis.mermaid.render(id, text, document.getElementById('scratch'));
        return null;
      } catch (error) {
        return String(error?.message ?? error);
      }
    }, [`diagram-${turn += 1}`, code]);
    const { exit, text } = await lookAt(diagramsOfRepository(), draw);
    console.log(text);
    return exit;
  } catch (error) {
    console.error(`Could not look at the diagrams: ${error.message}`);
    return 2;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main();
