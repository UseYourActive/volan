# Java versions

The version stands in the build file (`maven.compiler.release`), sometimes also in `.sdkmanrc` or the Dockerfile. New projects take the newest long-term version that all libraries support, proven by a build.

| Since | What to use | Instead of |
| --- | --- | --- |
| 17 | `record`, `sealed`, `switch` as an expression, text blocks, `instanceof` with a name, `Stream.toList()`, `java.net.http.HttpClient` | Classes with only data, long `if` chains |
| 21 | Virtual threads, records taken apart in `switch`, `getFirst()`, `getLast()`, `reversed()`, `Math.clamp` | Thread pools for work that waits, visitors |
| 25 | `_` for what is not needed, `Stream.gather` for windows and running totals, `ScopedValue` for data of one request | `ThreadLocal`, loops only for grouping |

**Not in production:** everything called preview. In Java 25 that still includes structured concurrency. String templates were taken away again.

## Moving up

| From → to | Look at |
| --- | --- |
| 8 → 17 | `javax.*` became `jakarta.*` in the frameworks of the same time. JAXB and JAX-WS need a dependency of their own. Libraries that open private parts of Java fail: update them first. `List.of` refuses `null` |
| 17 → 21 | Mostly nothing. Before switching on virtual threads look for `synchronized` around slow calls: it blocks the thread below; a `ReentrantLock` does not |
| 21 → 25 | `synchronized` no longer blocks it. Old serializers and caches warn about `sun.misc.Unsafe`: update them. No 32-bit images. Tools that change classes (coverage, mocks, agents) must know the new version |

One step at a time, each with all tests green. Change the version first, use the new language later.

## Easy to get wrong

- A record with a list is not protected: copy it in the constructor, `items = List.copyOf(items)`.
- Never put virtual threads into a pool, and expect nothing from them for work that only calculates. They make it easy to open more connections than the database has: limit those.
- Java 8 code that has to stay there: no `var`, records, `List.of` or `isBlank`. Write final classes, and dates with `java.time`.
