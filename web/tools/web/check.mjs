// What no linter knows about: the look comes from one place, and the web server lets the page reach its sign-in.
// Usage: node tools/web/check.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Where colours and sizes are chosen. */
const THEME = 'src/styles.scss';
const RULES = [
  [/#[0-9a-f]{3,8}\b(?=[^{]*;)|\b(?:rgb|hsl|oklch|lab)a?\(/i, 'a colour of its own: take one of var(--mat-sys-…)'],
  [/:[^;{]*\b(?!0)\d*\.?\d+px\b/, 'a size in px: take one of var(--space-…), or add a name for it to the theme'],
  [/!important/, '!important: it makes the next change harder'],
];

/** @param {string} text a style file, or a component with styles in it */
export function styleProblems(text, isScript = false) {
  // Of a script only its styles count; the lines stay the same
  const styles = isScript ? text.replace(/^[\s\S]*?(?=\bstyles: `)|(?<=\n {2}`,)[\s\S]*$/g, (part) => part.replace(/[^\n]/g, ' ')) : text;
  if (isScript && !/\bstyles: `/.test(text)) return [];
  return styles.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).split('\n')
    .flatMap((line, i) => (/@media/.test(line) ? [] : RULES.filter(([rule]) => rule.test(line)).map(([, say]) => ({ line: i + 1, text: say }))));
}

/** In a template a text would stay in one language, and a style would leave the theme. */
export function templateProblems(text) {
  const plain = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  const found = [...plain.matchAll(/\sstyle="/g)].map((m) => ({ at: m.index, text: 'style="…": write a class' }));
  const words = plain.replace(/\{\{[\s\S]*?\}\}/g, (c) => c.replace(/[^\n]/g, ' ')).replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/@(?:if|else if|for|switch|case|let)\b[^\n]*\{|@(?:else|empty|default)\s*\{|\}/g, (c) => ' '.repeat(c.length));
  for (const m of words.matchAll(/\p{L}{2,}[^\n]*/gu)) found.push({ at: m.index, text: `"${m[0].trim().slice(0, 40)}": every text belongs into core/texts` });
  for (const m of plain.matchAll(/\s(?:aria-label|title|placeholder|alt)="([^"]*\p{L}{2,}[^"]*)"/gu)) found.push({ at: m.index, text: `"${m[1]}": every text belongs into core/texts` });
  return found.map(({ at, text: say }) => ({ line: plain.slice(0, at).split('\n').length, text: say }));
}

/** The browser refuses to talk to an address the policy of the web server does not name. */
export function environmentProblems(config, server) {
  const { signIn } = JSON.parse(config);
  const allowed = /map ""\s+\$sign_in\s*\{\s*default\s+"([^"]+)"/.exec(server)?.[1];
  const wanted = [signIn.authority, ...Object.values(signIn.metadata ?? {}).filter((v) => typeof v === 'string' && /^https?:/.test(v))].map((a) => new URL(a).origin);
  const missing = [...new Set(wanted)].filter((o) => !allowed?.split(/\s+/).includes(o));
  return missing.map((o) => ({ line: 1, text: `the page asks ${o}, but environment.conf allows ${allowed ?? 'nothing'}` }));
}

export function check(root) {
  const read = (path) => readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n');
  const problems = [];
  const add = (file, found) => problems.push(...found.map((f) => ({ file, ...f })));
  const files = readdirSync(join(root, 'src'), { recursive: true }).map((f) => `src/${f.replaceAll('\\', '/')}`);
  for (const file of files) {
    if (file.endsWith('.scss') && file !== THEME) add(file, styleProblems(read(file)));
    if (file.endsWith('.html') && file !== 'src/index.html') add(file, templateProblems(read(file)));
    if (file.endsWith('.ts') && !file.endsWith('.spec.ts') && /@Component\(/.test(read(file))) {
      const text = read(file);
      add(file, styleProblems(text, true));
      const inline = /\btemplate: `([\s\S]*?)`/.exec(text);
      if (inline) add(file, templateProblems(inline[1]).map((p) => ({ ...p, line: p.line + text.slice(0, inline.index).split('\n').length - 1 })));
    }
  }
  const overlays = 'assembly-kubernetes/overlays';
  const environments = existsSync(join(root, overlays)) ? readdirSync(join(root, overlays)).map((e) => `${overlays}/${e}`) : [];
  for (const place of [...environments, 'localdeployment/environment']) add(`${place}/config.json`, environmentProblems(read(`${place}/config.json`), read(`${place}/environment.conf`)));
  return { problems, looked: files.length + environments.length + 1 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { problems, looked } = check(process.cwd());
  for (const { file, line, text } of problems) console.error(`${file}:${line} ${text}`);
  console.log(`${looked} files, ${problems.length} problems`);
  process.exitCode = problems.length ? 1 : 0;
}
