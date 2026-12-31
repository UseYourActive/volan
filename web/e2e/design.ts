import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { Page, TestInfo } from '@playwright/test';
import { overlooked } from './overlooked';
import { measured, standsStill, test as base } from './pages';

/** One thing the detector found on an open page. */
export interface Finding {
  antipattern: string;
  name: string;
  snippet?: string;
  selector?: string;
}

/** Playwright empties this folder before every run, so tools/design/report.mjs never reads the result of an older one. */
const RESULTS = 'test-results/browser/design';

/** Nothing leaves this computer: no telemetry, no search for updates, no account. */
const QUIET = {
  IMPECCABLE_OFFLINE: '1',
  IMPECCABLE_NO_TELEMETRY: '1',
  IMPECCABLE_NO_UPDATE_CHECK: '1',
  IMPECCABLE_NO_SIGN_IN_OFFER: '1',
  IMPECCABLE_NO_STALENESS_CHECK: '1',
  IMPECCABLE_NO_BROWSER: '1',
  DO_NOT_TRACK: '1',
};

/** Not a fixed number: on some machine a program already uses it. */
const freePort = () =>
  new Promise<number>((done, failed) => {
    const server = createServer().on('error', failed);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });

/** Every worker has a browser of its own, and the detector reads the open page through the port of that browser. */
export const test = base.extend<object, { devtools: number }>({
  devtools: [
    async ({ browserName: _ }, use) => {
      await use(await freePort());
    },
    { scope: 'worker' },
  ],
  launchOptions: [
    async ({ launchOptions, devtools }, use) => {
      const open = [`--remote-debugging-port=${devtools}`, '--remote-debugging-address=127.0.0.1'];
      await use({ ...launchOptions, args: [...(launchOptions.args ?? []), ...open] });
    },
    { scope: 'worker' },
  ],
});

/**
 * The elements that ask the detector to look away: its attribute data-impeccable-ignore, and the names of its own
 * overlays, which it skips. No option switches this off, so tools/design/report.mjs refuses every one of them.
 */
export const silenced = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((element) =>
        [...element.attributes].some(
          ({ name, value }) =>
            name.startsWith('data-impeccable') || (/^(id|class)$/.test(name) && /impeccable/i.test(value)),
        ),
      )
      .map((element) => (element.cloneNode() as Element).outerHTML.replace(/<\/[^>]*>$/, '').slice(0, 200)),
  );

/** Lets the detector of Impeccable measure the page as it is shown now. It never loads, moves or resizes it. */
export async function detect(page: Page, devtools: number): Promise<Finding[]> {
  const detector = 'node_modules/impeccable/cli/bin/cli.js';
  const args = [detector, 'detect', '--cdp', String(devtools), '--target', page.url(), '--json', '--no-config'];
  const options = { env: { ...process.env, ...QUIET }, timeout: 20_000, maxBuffer: 16 * 1024 * 1024 };
  measured.add(page);
  const found = await new Promise<Finding[]>((done, failed) => {
    execFile(process.execPath, args, options, (error, out, problems) => {
      // 0: nothing found, 2: something found. Everything else means that nobody looked at the page
      if (error && error.code !== 2) failed(new Error(`The detector did not run: ${error.message}\n${problems}`));
      else done(JSON.parse(out) as Finding[]);
    });
  });
  await page.evaluate(() => undefined); // what the browser reported until now has arrived after this
  measured.delete(page);
  return found;
}

/** Measures the page in light and in dark, and leaves it as it was. tools/design/report.mjs judges what was found. */
export async function measure(
  page: Page,
  devtools: number,
  info: TestInfo,
  name: string,
  folder = RESULTS,
): Promise<void> {
  const isDark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const signedIn = (await page.locator('header nav').count()) > 0;
  mkdirSync(folder, { recursive: true });
  // Who takes a picture in dark mode has already taken the light one
  for (const scheme of isDark ? (['dark'] as const) : (['light', 'dark'] as const)) {
    await page.emulateMedia({ colorScheme: scheme });
    await standsStill(page);
    const view = { name, path: new URL(page.url()).pathname, signedIn, width: info.project.name, scheme };
    const found = await detect(page, devtools);
    const findings = [...found, ...(await overlooked(page, found))];
    const result = { ...view, silenced: await silenced(page), findings };
    writeFileSync(join(folder, `${name}-${info.project.name}-${scheme}.json`), JSON.stringify(result));
  }
  if (!isDark) await page.emulateMedia({ colorScheme: 'light' });
}
