---
date: 2026-12-30
---
# A script did nothing in Kubernetes and ended green

It asked whether it was the file that was started. Files of a ConfigMap are links, so the two names differed and nothing ran.
**Rule:** compare with `realpathSync(process.argv[1])`. Let a job print what it did, and test for the result, not for the end.
