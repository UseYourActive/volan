---
date: 2026-12-30
---
# After a release some people saw a white page

The web server answered every unknown path with the page itself. A browser that still had the old page asked for an old script and got HTML.
**Rule:** Only paths without a file ending get the page. A missing file is a 404, the page is never cached, and files with a hash in their name are kept for ever.
