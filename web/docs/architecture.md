# Architecture

```mermaid
flowchart LR
  person([Member, or customer of the example]) --> gateway[API gateway]
  gateway -- /app --> web[web: nginx with the files]
  gateway -- /garage and /orders --> garage[garage]
  person -- signs in --> login[Sign-in, OpenID Connect]
  web -- errors of browsers --> collector[Collector of the logs]
```

| Question | Answer |
| --- | --- |
| Where does it run | In the browser. The server holds files only, no data and no keys |
| How does a page get data | `Api` in `core/api`: types from the contract, the token, a limit of 15 seconds, and one form of error (`ApiProblem`) with a code |
| Who is the person | `SignIn` in `core/sign-in`. The token stays in memory; after a reload the sign-in gives a new one without asking ([0002](decisions/0002-tokens-only-in-memory.md)). With `signIn.provider` in `config.json` the sign-in leads straight to that provider (`kc_idp_hint`), without it the sign-in asks by itself. Who comes back with `access_denied` reads that the account is not invited and can choose another one. Keycloak itself keeps whoever it refuses on its own page; the link there comes back with `sign_in_ended`, which says only that nobody was signed in, and offers another account too. The sign-in always gets the chosen language (`ui_locales`), for these pages. Every other error says that signing in did not work, also when a reload finds the sign-in down. After the button the page says that the sign-in is being opened, after a reload that the page is loading. When the sign-in does not give its settings within 15 seconds, the page says that signing in did not work; after that the browser itself waits for the page of the sign-in |
| Who decides what a person may do | The services. The client hides what is not allowed, but that is comfort and no protection |
| Which texts | `core/texts`: one file per language, checked by the compiler for missing ones. The services send codes, and the client says them in words |
| What differs between environments | Two files in `/etc/web`, from `assembly-kubernetes/overlays`: `config.json` for the browser, `environment.conf` for the web server ([0001](decisions/0001-one-image-for-all-environments.md)) |
| What happens with an error in a browser | It goes to `/app/error-report` and from there to the logs of the project, at most five per visit and without personal data; the alarm for errors in the logs makes a ticket when ten or more arrive within ten minutes |

## What a browser may do

The web server sends a strict policy with every answer: only scripts from here, no inline ones, only the manifest from here, calls only to the same address and to the sign-in, and nobody may show the page in a frame. A new address, for example of a map, is refused until it is in `server/headers.conf`. Then ask first whether it is really needed.

## On the home screen

`public/manifest.webmanifest` lets a phone put the client on its home screen, where it opens without the bar of the browser. The browser takes it only because the policy names `manifest-src 'self'`, and the web server sends it as `application/manifest+json`. An iPhone takes its picture and title from `index.html` instead. All pictures are made from `public/icon.svg` with `npm run icons`.

The page fills the whole screen (`viewport-fit=cover`). What the phone covers is in `--covered-top`, `--covered-right`, `--covered-bottom` and `--covered-left` of the theme. There is no service worker: without a connection nothing opens.
