// The colours of the theme as a list: src/theme-colours.json. Sass makes them from src/styles.scss; the Android app has
// no Sass, and its test compares its own colours with this list. "npm run lint" fails when the list is old.
// Usage: node tools/web/theme.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LIST = 'src/theme-colours.json';

/** @param {string} css what Sass made of the theme @returns the colour of each role, such as { primary: { light, dark } } */
export function coloursIn(css) {
  const roles = [...css.matchAll(/--mat-sys-([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g)];
  if (!roles.length) throw new Error('No colour found: does the theme still write light-dark(#…, #…)?');
  return Object.fromEntries(roles.map(([, role, light, dark]) => [role, { light, dark }]).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The list as it has to be, from the theme as it is. */
export function listOf(root) {
  // Angular builds with this Sass too
  const angular = createRequire(join(root, 'package.json')).resolve('@angular/build/package.json');
  const sass = createRequire(angular)('sass');
  const { css } = sass.compile(join(root, 'src/styles.scss'), { loadPaths: [join(root, 'node_modules')] });
  return `${JSON.stringify(coloursIn(css), null, 2)}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const list = listOf(process.cwd());
  if (!process.argv.includes('--check')) writeFileSync(LIST, list);
  else if (readFileSync(LIST, 'utf8').replaceAll('\r\n', '\n') !== list) {
    console.error(`${LIST}:1 is older than src/styles.scss: node tools/web/theme.mjs, then give the app the same colours (android/app/src/main/kotlin/com/volan/app/theme/Colours.kt)`);
    process.exitCode = 1;
  }
}
