---
date: 2026-12-30
---
# Every call went out without a token

A class made its client in one line and the function that adds the token in a line below. Fields are made in the order they are written, so the client got nothing. The page showed only "signed out".
**Rule:** A field that uses another one stands below it. Browser tests fail on every error the browser reports, also when the page looks right.
