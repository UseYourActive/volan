---
status: open
date: 2026-12-30
---
# Reports read the tables of the orders service

## Symptom

A change of a column in orders breaks the monthly report.

## Cause

The report existed before the service was split off, and still uses its database.

## Not part of this

The report itself is correct; its numbers are not in question.

## Who decides

Maria, product owner

## Look again on

2027-03-31

## How we notice that it gets worse

Number of tickets with the label `report-broken`; one a month today.

## What happens if we do nothing

Every change of orders needs an extra test of the report, and sooner or later a month closes late.

## Smallest step that helps

A view that only the report uses, tested in the pipeline of orders.

## Real solution

The report listens to the messages of orders and keeps data of its own.

## Paid when

No user but the orders service can read its tables.
