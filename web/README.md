# web

The web client of volan: members add, see, change and archive their cars, keep their papers and note their fills and expenses, and see what a car costs; whoever signs in lands on what ends next over all their cars, below the open reminders. Angular, one application for all services.

## Run it on your computer

You need Node 24.15 or newer, and Docker for the real image.

```shell
npm ci --ignore-scripts
npm start            # http://127.0.0.1:4200/app/ with every change at once; sign-in, cars, a few makes and models, papers, what ends next, its reminders, fills, expenses and costs are played, no service is needed
npm run lint         # types, style of the code, and that colours and texts are where they belong
npm test             # components
npm run browser      # once: gets the browser of the tests
npm run e2e          # the real image in a real browser, desktop and phone
npm run pictures     # a picture of every page, in test-results/pictures, and what the design detector measured there
npm run speed        # how quick the pages are on a phone, against the limits in tools/speed/limits.mjs: about four minutes, needs the browser and Docker
npm run icons        # after a change of public/icon.svg: the pictures for the home screen
```

The sign-in asks who you are, without a password: Anna has many cars, Ben and Sam have none; everybody is a member. The same sign-in also serves the app: it sends people back to `com.volan.app:/signed-in`, to `com.volan.app.test:/signed-in` (the test build) and to `com.volan.app.shrunk:/signed-in` (the build for the emulator), and as Keycloak does it gives everybody a refresh token, also without `offline_access`. It works once, and the app gives it back at `/revoke` when somebody signs out. A restart ends these sessions.

What `npm run speed` measures, where the limits come from and when they may change: [quality target](../docs/quality/0004-speed-of-the-pages.md). Run nothing else beside it, because the numbers depend on a free processor.

With the real services: `node tools/local/cluster.mjs up` in the devtools.

## Where things are

| Folder | |
| --- | --- |
| `src/app/features/<name>` | The pages of one feature. They never use another feature, with two exceptions: the page of a car shows what ends next and the section of `papers`, the last expenses of `expenses` and the last consumption of `fuel`; a reminder in `deadlines` takes from `papers` on which day the next paper begins |
| `src/app/shared` | Parts that several features use: loading, a problem, a question before something final |
| `src/app/core` | Once per application: settings, sign-in, calls to the services, texts, reports of errors |
| `src/styles.scss` | The theme. Every colour and size comes from here |
| `src/theme-colours.json` | The colours that Sass makes of it, for the test of the Android app. Generated: `node tools/web/theme.mjs` |
| `api-management/used` | Copies of the contracts of the services this client calls; the types are made from them |
| `server` | The web server in the image, with what a browser is allowed to do |
| `assembly-kubernetes` | How it runs, and what differs between the environments |

## More

- [How a page looks and behaves](docs/design.md)
- [How it is built](docs/architecture.md)
- [What it must do](docs/requirements.md)
- Why it is built this way: [one image](docs/decisions/0001-one-image-for-all-environments.md), [tokens](docs/decisions/0002-tokens-only-in-memory.md), [texts](docs/decisions/0003-texts-in-typed-files.md), and [what holds for the whole project](../docs/decisions/README.md)
