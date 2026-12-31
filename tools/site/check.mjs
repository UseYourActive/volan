// Fails when a page of the finished site links to a page, a picture or a heading that does not exist.
// Usage: node tools/site/check.mjs       after: npm run build
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** @returns {string[]} one line per broken link; `skip` are folders made by other tools */
export function brokenLinks(folder, base, skip = ['model', 'assets']) {
  const files = readdirSync(folder, { recursive: true }).map((f) => String(f).replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.html') && f !== '404.html' && !skip.includes(f.split('/')[0]));
  const html = new Map(files.map((f) => [f, readFileSync(join(folder, f), 'utf8')]));
  const ids = new Map([...html].map(([f, text]) => [f, new Set([...text.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))]));
  const broken = new Set();
  for (const [file, text] of html) {
    for (const [, link] of text.matchAll(/<(?:a|img)\b[^>]*? (?:href|src)="([^"]+)"/g)) {
      const url = new URL(link.replaceAll('&amp;', '&'), `http://site${base}${file}`);
      if (url.host !== 'site' || !url.protocol.startsWith('http')) continue;
      const path = decodeURIComponent(url.pathname);
      const inside = path.startsWith(base) ? path.slice(base.length) : null;
      const target = inside === null ? null : [inside, `${inside}.html`, `${inside.replace(/\/$/, '')}/index.html`.replace(/^\//, '')].find((p) => p && isFile(join(folder, p)));
      const anchor = decodeURIComponent(url.hash.slice(1));
      if (!target) broken.add(`${file}: ${link} does not exist`);
      else if (anchor && ids.has(target) && !ids.get(target).has(anchor)) broken.add(`${file}: ${link} has no such heading`);
    }
  }
  return [...broken];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { repository } = JSON.parse(readFileSync('project.json', 'utf8'));
  const broken = brokenLinks('.vitepress/dist', `/${repository}/`);
  console.log(broken.join('\n') || 'All links of the site work');
  process.exitCode = broken.length ? 1 : 0;
}
