---
status: accepted
date: 2026-12-31
---
# Files are in the database

## Problem

A photo or a PDF of a paper, a fill or an expense has to be kept somewhere. It is private, and it must not get lost.

## What matters

1. Only the owner of the car gets it, and it goes when its entry goes
2. A copy of the database holds it without further work
3. Nothing new to operate or to pay

## Decision

The content MUST be in PostgreSQL, in the column `content` (`bytea`) of a table of its own, `t_attachment`. A foreign key with `ON DELETE CASCADE` ties it to exactly one paper, fill or expense. Only the query that opens one file MAY read `content`; lists, counts and repeats name their other columns.

The picture of a car is kept in the same way since #302, in `t_car_photo`: one for each car, of at most 3 MB, tied to the car.

An attachment has at most 10 MB, an entry at most 5 of them, and at most 3 files, pictures of cars included, are in the memory of a pod at once.

## Rejected

- **The storage of AWS.** Good, because it is made for files. Bad, because it stays unused ([decision 0006](../../../../docs/decisions/0006-one-free-server.md)), and a file and its row can disagree.
- **A folder on a disk.** Good, because it is cheap. Bad, because it needs a second backup and can disagree with the table too.
- **A column in the tables of papers, fills and expenses.** Good, because it needs no further table. Bad, because it is the same three times, an entry could not have several files, and every list of entries would read them.

## Price

The database and each copy of it grow with the files: a thousand photos of 3 MB are 3 GB. The disk of PostgreSQL on the laptop asks for only 5 GiB (`tools/local/manifests/postgres.yaml`), so there it is too small long before 10 GB. A file is in the memory as a whole while it is read, written or sent.

## Look again when

The database is larger than about 10 GB, or files have to wait for their turn every day.
