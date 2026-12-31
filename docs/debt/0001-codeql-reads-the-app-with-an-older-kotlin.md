---
status: open
date: 2026-12-31
---
# CodeQL reads the app with an older Kotlin

## Symptom

The app is built with Kotlin 2.5.0. For the security analysis alone, `codeql.yml` builds it with Kotlin 2.4.21.

## Cause

CodeQL reads Kotlin while the compiler runs and must know its version. The newest one, 2.27.7, stops at 2.5.0: "Kotlin version 2.5.0 is too recent. CodeQL currently supports versions below 2.4.30".

## Not part of this

The app that people install, its tests and Android lint: they use the version in `android/gradle/libs.versions.toml`. The analysis of the Java services builds nothing.

## Who decides

The owner of the project.

## Look again on

2027-01-31

## How we notice that it gets worse

The job `codeql (android)` turns red: when the code uses something that only a newer Kotlin has, and when CodeQL read fewer Kotlin files than there are. It never passes without having read them.

## What happens if we do nothing

Security faults are still found. But the first use of a feature of Kotlin 2.5 stops the pull request that brings it.

## Smallest step that helps

Raise `KOTLIN` in `.github/workflows/codeql.yml` as far as CodeQL allows.

## Real solution

Take the CodeQL that knows Kotlin 2.5; its [list of versions](https://github.com/github/codeql/blob/main/java/kotlin-extractor/versions.bzl) on the branch `main` already has 2.5.0. Then remove the variable `KOTLIN`, the line with `sed` and `--write-locks`.

## Paid when

`codeql (android)` is green without the variable `KOTLIN` in `codeql.yml`.
