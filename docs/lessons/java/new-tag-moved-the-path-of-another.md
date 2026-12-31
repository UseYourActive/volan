---
date: 2026-12-31
---
# A new tag in the contract made every path of another resource answer 404

The paths of `Fills` lie below those of `Cars`. The generator then leaves the path of `CarsApi` empty and writes the whole path to each method, while `CarResource` still repeated the old one: the paths were doubled, and the build stayed green until a test called one.
**Rule:** after a new tag, compare `@Path` of every generated interface with its resource, and run the tests of all resources.
