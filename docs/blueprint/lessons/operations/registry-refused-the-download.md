---
date: 2026-12-30
---
# A registry refused one image, and nothing started

One image came from a registry that limits anonymous downloads by address. GitHub's machines share theirs, so the cluster failed only now and then.
**Rule:** take an image from the registry the others come from, pinned by its digest, and look at the images that a foreign manifest brings along.
