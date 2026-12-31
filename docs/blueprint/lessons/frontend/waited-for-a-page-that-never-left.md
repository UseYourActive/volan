---
date: 2026-12-31
---
# The page waited for a departure that did not happen

After a reload the client asks the sign-in again and shows nothing until the browser leaves. When the sign-in was down nobody left, and the page stayed white for ever.
**Rule:** whoever waits for the browser to leave also handles that it stays: the fault, the slow answer, and the button "back".

Playwright switches off the cache that brings a page back as it was left, and people have it on. So "back" is tested in a browser with that cache; without it the test was green while the page went on waiting.
