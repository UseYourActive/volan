// Measures how quick the pages are on a phone: the real image with a played sign-in and played cars, each page three times.
// Usage: npm run speed            starts the image, measures, and judges with tools/speed/limits.mjs
//        npm run speed -- --times 10    judges ten measurements in a row, each with a new browser
// Writes test-results/speed/speed.md and the full results of Lighthouse next to it. Nothing leaves this computer.
// Exit: 0 no hard limit is passed, 1 one is, or a page was not reached
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { launch } from 'puppeteer-core';
import { routesOf } from '../design/report.mjs';
import { judge, middle, numbersOf, summary } from './judge.mjs';
import { PAGES } from './limits.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const FOLDER = join(root, 'test-results/speed');
const FRONT = 'http://127.0.0.1:4201';
const RUNS = 3;
const PATIENCE = 30_000; // for a state of a page, never for a speed

/**
 * Lighthouse loads each page with an empty cache and as a phone: a small screen, slow 4G and a quarter of the processor.
 * The browser really is slowed down (`devtools`). Its usual way, a fast load and a calculation (`simulate`), does not see
 * that our pages are drawn by their script: it gave the page for signing in 0.75 s, less than the script alone needs.
 *
 * The blocking time is only known when 5 s without a long task follow the page. Lighthouse waits 5.25 s by itself, and one task
 * of just over 50 ms that it does not notice while it waits leaves no such window. In 11 s one task always leaves 5 s before or after it.
 */
export const FLAGS = {
  throttlingMethod: 'devtools',
  cpuQuietThresholdMs: 11_000,
  logLevel: 'error',
  output: 'json',
  onlyAudits: ['network-requests', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift'],
  disableFullPageScreenshot: true,
};

const answers = async () => {
  try { return (await fetch(`${FRONT}/app/`)).ok; } catch { return false; }
};

/** Starts the image as the browser tests do. Gives the way to stop it. */
async function start() {
  if (await answers()) {
    if (process.env.CI) throw new Error(`Something answers at ${FRONT} already, and nobody knows what it would measure`);
    console.log(`Measures what runs at ${FRONT} already`);
    return async () => {};
  }
  const server = spawn(process.execPath, [join(root, 'localdeployment/local.mjs'), 'image'], { stdio: 'inherit' });
  const ended = new Promise((done) => server.once('exit', done));
  const stop = async () => {
    server.kill('SIGTERM');
    await ended;
  };
  const until = Date.now() + 300_000; // the image may have to be built first
  while (!(await answers())) {
    if (server.exitCode !== null) throw new Error('The image did not start');
    if (Date.now() > until) {
      await stop();
      throw new Error('The image does not answer after five minutes');
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return stop;
}

const press = (tab, selector) => tab.locator(selector).setTimeout(PATIENCE).click();
const open = (tab, path) => tab.goto(FRONT + path, { waitUntil: 'load', timeout: PATIENCE });

/** Signs in as Anna, who has many cars. The token stays in the memory of the page; the played sign-in knows her by its cookie. */
async function signIn(browser) {
  const tab = await browser.newPage();
  await open(tab, '/app/cars');
  await press(tab, 'app-sign-in-page button');
  await press(tab, 'a[href*="person=anna"]');
  await tab.waitForSelector('app-cars-page tbody a', { timeout: PATIENCE });
  return tab;
}

/** The address of the car with papers, fills and expenses: it has the fullest page. */
const carOf = (tab) => tab.$$eval('app-cars-page tbody a', (links) => links.find((a) => a.textContent.startsWith('Old van')).getAttribute('href'));

/** Whether the tab shows the wanted page with its content, and not the page for signing in or another one. */
async function reached(tab, path, shows) {
  const there = await tab.waitForSelector(shows, { timeout: 10_000 }).then(() => true, () => false); // Lighthouse has waited already
  const at = new URL(tab.url()).pathname;
  if (at !== path) return `${at} was shown instead of ${path}`;
  if (there) return '';
  return (await tab.$('app-sign-in-page')) ? `the page for signing in was shown at ${path}` : `${path} did not show ${shows}`;
}

/** One load of one page. */
async function load(tab, page, path, name) {
  await tab.bringToFront(); // a tab behind another one paints nothing
  const result = await lighthouse(FRONT + path, FLAGS, undefined, tab);
  if (!result) throw new Error('Lighthouse gave no result');
  writeFileSync(join(FOLDER, `${name}.json`), result.report);
  const { lhr } = result;
  const missed = lhr.runtimeError?.message ?? (await reached(tab, path, page.shows));
  return missed ? { missed } : numbersOf(lhr);
}

/** All pages three times, one round after the other, so that a slow moment of the computer does not hit one page alone. */
async function measure(browser, pages, time) {
  const stranger = await browser.createBrowserContext();
  const tabs = { out: await stranger.newPage(), in: await signIn(browser) };
  const car = await carOf(tabs.in);
  const loads = Object.fromEntries(pages.map((page) => [page.name, []]));
  for (let run = 1; run <= RUNS; run++) for (const page of pages) {
    const path = page.path.replace('/cars/:carId', car.replace(/^\/app/, ''));
    loads[page.name].push(await load(page.signedIn ? tabs.in : tabs.out, page, path, `${time}-${page.name.replaceAll(' ', '-')}-${run}`));
  }
  await tabs.in.close();
  await stranger.close();
  return Object.fromEntries(Object.entries(loads).map(([name, all]) => [name, middle(all)]));
}

async function main(args) {
  const { values } = parseArgs({ args, options: { times: { type: 'string', default: '1' } } });
  const times = Number(values.times);
  if (!Number.isInteger(times) || times < 1) throw new Error('--times takes a whole number from 1');
  const routes = routesOf(readFileSync(join(root, 'src/app/app.routes.ts'), 'utf8'));
  const pages = PAGES.filter((page) => !page.comesWith || routes.includes(page.route));
  rmSync(FOLDER, { recursive: true, force: true });
  mkdirSync(FOLDER, { recursive: true });
  const stop = await start();
  let refused = 0;
  try {
    for (let time = 1; time <= times; time++) {
      // The sandbox needs rights that the machines of GitHub do not give; Playwright leaves it out too. Only our own pages are opened.
      const browser = await launch({ executablePath: chromium.executablePath(), headless: true, args: ['--lang=en-GB', '--no-sandbox'] });
      try {
        const judged = judge(await measure(browser, pages, time), PAGES);
        const text = summary(judged);
        appendFileSync(join(FOLDER, 'speed.md'), text);
        if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
        console.log(text);
        for (const w of judged.warnings) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : 'warning  '}${w}`);
        for (const r of judged.refusals) console.error(`FAIL  ${r}`);
        refused += judged.refusals.length;
      } finally { await browser.close(); }
    }
  } finally { await stop(); }
  return refused ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2));
