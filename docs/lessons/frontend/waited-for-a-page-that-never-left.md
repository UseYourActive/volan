---
date: 2026-12-31
---
# The page waited for a departure that did not happen

After a reload the client asks the sign-in again and shows nothing until the browser leaves. When the sign-in was down nobody left, and the page stayed white for ever.
**Rule:** whoever waits for the browser to leave also handles that it stays: the fault, the slow answer, and the button "back". `web/e2e/sign-in.spec.ts` tries it with the sign-in blocked, `web/e2e/back.spec.ts` with the button "back".

"Back" needs a browser of its own: Playwright switches off the cache that brings a page back as it was left, and people have it on. Without it the test was green while the page went on waiting, because it began to listen for the return only after the return.
