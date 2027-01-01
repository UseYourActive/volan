// The pages whose speed is measured, and their limits. Where the numbers come from and when they may change:
// docs/quality/0004-speed-of-the-pages.md in the root folder.

/**
 * What is measured of each page. `show` writes it for people, with the unit of its limit.
 * @type {Record<string, { title: string, show: (value: number) => string }>}
 */
export const NUMBERS = {
  scripts: { title: 'All scripts', show: (bytes) => `${(bytes / 1000).toFixed(1)} kB` }, // as they are sent, compressed
  largest: { title: 'Largest content', show: (ms) => `${(ms / 1000).toFixed(2)} s` },
  blocking: { title: 'Blocking time', show: (ms) => `${Math.round(ms)} ms` },
  shift: { title: 'Shift of the layout', show: (score) => score.toFixed(3) },
};

/**
 * `route` is the path in app.routes.ts, `path` the address that is opened, `shows` what only this page has once its content is there.
 * `comesWith` names the ticket of a page that is still being built: it is measured from the moment its route exists.
 * A number in `onlyWarns` was not below its limit in ten measurements in a row, so it refuses nothing.
 * @typedef {{ name: string, route: string, path: string, shows: string, signedIn: boolean, comesWith?: string,
 *   limits: { scripts: number, largest: number, blocking: number, shift: number }, onlyWarns?: string[] }} Page
 * @type {Page[]}
 */
export const PAGES = [
  {
    name: 'signing in', route: 'cars', path: '/app/cars', shows: 'app-sign-in-page button', signedIn: false,
    limits: { scripts: 195_000, largest: 3800, blocking: 200, shift: 0.1 },
  },
  {
    name: 'what ends next', route: '', path: '/app/', shows: 'app-deadlines-page tbody a', signedIn: true, comesWith: '#412',
    limits: { scripts: 195_000, largest: 6000, blocking: 200, shift: 0.1 },
  },
  {
    name: 'the cars', route: 'cars', path: '/app/cars', shows: 'app-cars-page tbody a', signedIn: true,
    limits: { scripts: 195_000, largest: 6000, blocking: 200, shift: 0.1 },
  },
  {
    name: 'one car', route: 'cars/:carId', path: '/app/cars/:carId', shows: 'app-car-page app-papers-section a', signedIn: true,
    limits: { scripts: 235_000, largest: 7400, blocking: 200, shift: 0.1 },
  },
];
