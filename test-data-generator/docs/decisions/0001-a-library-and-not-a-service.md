---
status: accepted
date: 2026-12-30
---

# 0001: The test data generator is a library with a command line

## Problem

The tests of every service, the web client and people who try something out need the same realistic data. Where does it come from?

## What matters

- A test must not fail because another program is down.
- A failed test can be repeated exactly.
- Programs that are not written in Java can use it too.

## Decision

A Java library without dependencies. Everything follows from a seed. The same file also starts from the command line and writes one JSON object per line.

## Rejected

- **A service of its own.** Every language could call it, but it has to be deployed, secured and kept alive, and all tests stop with it.
- **A copy in every service.** Three copies of "a valid order" soon mean three different things.
- **Data copied from production.** Personal data does not belong into a test, and removing it safely is harder than inventing it.

## Price

A new version reaches a service only when it updates the library.

## Look again when

Testers without a computer for developers need data by hand, or the data needs keys that must not leave a server.
