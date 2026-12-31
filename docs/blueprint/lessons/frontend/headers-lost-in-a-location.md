---
date: 2026-12-30
---
# The page had no security policy, but the rest had

nginx forgets the headers of the server block in every location that adds one of its own, such as `Cache-Control`.
**Rule:** Put the headers into one file and include it in each location that adds a header. A test asks for the headers of the page and of a script.
