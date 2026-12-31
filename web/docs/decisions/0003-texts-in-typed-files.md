---
status: accepted
date: 2026-12-30
---
# Texts are in typed files, all languages in one build

## Problem

The way of Angular makes one build per language and changes it with a reload. Missing translations are found late.

## What matters

1. A missing text is found before a person sees it
2. An agent changes a text in one place
3. A small first load

## Decision

Every language MUST be a file in `core/texts` of the type of the English one, so the compiler finds what is missing. Dates, numbers, money and plural forms MUST come from `Intl` of the browser. A template MUST NOT contain a text; `tools/web/check.mjs` refuses it.

## Rejected

- **`@angular/localize`.** Good, because translators know its files. Bad, because it needs one build and one address per language.
- **A library that loads JSON files.** Good, because texts change without a release. Bad, because a missing key is only seen on the page.

## Price

All languages are loaded at the start, about 1 kB each.

## Look again when

There are more than five languages, or people outside the team translate.
