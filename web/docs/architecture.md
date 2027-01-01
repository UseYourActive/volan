# Architecture

```mermaid
flowchart LR
  person([Member]) --> gateway[API gateway]
  gateway -- /app --> web[web: nginx with the files]
  gateway -- /garage --> garage[garage]
  person -- signs in --> login[Sign-in, OpenID Connect]
  web -- errors of browsers --> collector[Collector of the logs]
```

| Question | Answer |
| --- | --- |
| Where does it run | In the browser. The server holds files only, no data and no keys |
| How does a page get data | `Api` in `core/api`: types from the contract, the token, a limit of 15 seconds, and one form of error (`ApiProblem`) with a code |
| When are the reminders read | `Reminders` in `features/deadlines` keeps them for the first page and the menu. It reads them at the start, when the page becomes visible again and the last reading is at least a minute old, and after this client has changed a car or a paper (`Api.deadlineChanges`). The first page waits for their first answer, or for the failure, before it shows what ends next: otherwise that would move down below a finger |
| Who is the person | `SignIn` in `core/sign-in`. The token stays in memory; after a reload the sign-in gives a new one without asking ([0002](decisions/0002-tokens-only-in-memory.md)). This way after a reload replaces the entry in the history of the browser, so one press of "back" leads to the page before; the buttons "Sign in" and "Choose another account" add an entry, so "back" from the sign-in leads to the welcome page. A minute before the token ends, the library renews it with the refresh token, and the page notices nothing. When the computer or phone slept past the end, the renewal begins once the page is awake: the page with its form stays, and a call waits for the new token. Once the token has ended, the page says that the time was over when the sign-in refuses the renewal, when it cannot be reached (also when the connection is only not back yet), or when no answer has come after 8 seconds. The library notices the end up to 6 seconds late, so without an answer this is at most 15 seconds after the end or after waking up. An answer that comes after that, or after signing out, signs nobody in. A 401 of a service ends the sign-in at once. With `signIn.provider` in `config.json` the sign-in leads straight to that provider (`kc_idp_hint`), without it the sign-in asks by itself. Who comes back with `access_denied` reads that the account is not invited and can choose another one. Keycloak itself keeps whoever it refuses on its own page; the link there comes back with `sign_in_ended`, which says only that nobody was signed in, and offers another account too. The sign-in always gets the chosen language (`ui_locales`), for these pages. Every other error says that signing in did not work, also when a reload finds the sign-in down. After the button the page says that the sign-in is being opened, after a reload that the page is loading. When the sign-in does not give its settings within 15 seconds, the page says that signing in did not work; after that the browser itself waits for the page of the sign-in |
| What does a tab keep | In `sessionStorage`: that somebody was signed in, what the sign-in library needs on its way, and drafts. A draft is what was typed into a form for something new, also when it is not valid yet, with its idempotency key; `Draft` in `shared/draft.ts` writes it at every change under `draft:<sub of the person>:<name of the form>`, never a token or a file. It is put back when the same person opens the form again in this tab, also after a reload or after the sign-in ran out, and nothing is sent by itself. It is deleted after saving, after "Discard what you typed", when the form has only its first values again, when it does not fit the form, on signing out, and when somebody else signs in. A form for something that exists keeps no draft: it could overwrite what is newer |
| Who decides what a person may do | The services. The client hides what is not allowed, but that is comfort and no protection |
| Which texts | `core/texts/<language>/<feature>.ts`: a file for each language and feature, checked by the compiler for missing texts. The services send codes, and the client says them in words |
| What differs between environments | Two files in `/etc/web`, from `assembly-kubernetes/overlays`: `config.json` for the browser, `environment.conf` for the web server ([0001](decisions/0001-one-image-for-all-environments.md)) |
| What happens with an error in a browser | It goes to `/app/error-report` and from there to the logs of the project, at most five per visit and without personal data; the alarm for errors in the logs makes a ticket when ten or more arrive within ten minutes |

## What a browser may do

The web server sends a strict policy with every answer: only scripts from here, no inline ones, only the manifest from here, calls only to the same address and to the sign-in, and nobody may show the page in a frame. A new address, for example of a map, is refused until it is in `server/headers.conf`. Then ask first whether it is really needed.

## On the home screen

`public/manifest.webmanifest` lets a phone put the client on its home screen, where it opens without the bar of the browser. The browser takes it only because the policy names `manifest-src 'self'`, and the web server sends it as `application/manifest+json`. An iPhone takes its picture and title from `index.html` instead. All pictures are made from `public/icon.svg` with `npm run icons`.

The page fills the whole screen (`viewport-fit=cover`). What the phone covers is in `--covered-top`, `--covered-right`, `--covered-bottom` and `--covered-left` of the theme. There is no service worker: without a connection nothing opens.
