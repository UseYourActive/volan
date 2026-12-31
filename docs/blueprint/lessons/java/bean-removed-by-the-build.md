---
date: 2026-12-30
---
# A bean was not found although it exists

The build removes beans that nobody injects.
**Rule:** mark a bean that is only looked up at runtime with `@Unremovable`.
