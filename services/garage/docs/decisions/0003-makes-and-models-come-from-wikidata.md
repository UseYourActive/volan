---
status: accepted
date: 2026-12-31
---
# Makes and models come from Wikidata, sorted by hand

## Problem

Make and model of a car are chosen, not typed, so the service needs a list of them. It has to know old and Eastern European cars too, and we may publish it, because this repository is public.

## What matters

1. A licence that allows us to publish the list and to change it
2. The cars that really drive here: a Moskvich and a Trabant as well as a Tesla
3. An entry can be kept with a car for ever

## Decision

The list was read from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) (licence CC0) on 2026-12-31. It is in the script `V011.00__first_makes_and_models.sql`: 178 makes and 2,973 models. 169 makes and 2,320 models have the number of their entry in Wikidata.

Wikidata only proposed. This query, for the kinds `Q3231690` (car model) and `Q59773381` (car model series), gave 8,704 entries; names, brand (`P1716`), manufacturer (`P176`) and year were asked for in groups of 400, because one query for everything ends after 60 seconds:

```sparql
SELECT DISTINCT ?item ?links WHERE {
  ?item wdt:P31 wd:Q3231690 ; wikibase:sitelinks ?links .
  FILTER(?links >= 3)
}
```

What was done by hand:

- **Left out:** generations ("Audi A8 D4"), concepts, racing cars, trucks, motorcycles, cars from before about 1960, and models that were sold only in Asia or America. Some American and Japanese ones that people bring to Europe themselves stayed
- **Put together:** a car with two names is one entry, and the other name is a search name: Honda Jazz and Fit, Hyundai Coupé and Tiburon. Engines and doors are search names too where people say them: Lada Samara has "2108" and "2109", Rover 200 has "214"
- **Added without a number:** models that people know and Wikidata does not have under that name, or only as a page that lists several meanings
- **Corrected:** `Q898118`, called "Audi MP01" in English, is the Audi 100. Bulgarian and short names were written by hand
- **Two cars of Saab** have the same name when hyphens do not count, the 9-5 and the 95 of 1959. The old one is called "95 (1959)"

A key MUST NOT be changed, removed or used for something else. A name may be corrected, and an entry may be added, each with one more script; [how](../../agents/playbooks/car-list.md).

## Rejected

- **[global-car-models](https://github.com/serhatkildaci/global-car-models).** Good, because it is ready to use. Bad, because Moskvich, Trabant, Wartburg, GAZ, ZAZ, Zastava and Great Wall are missing, and it does not say where its data comes from.
- **[vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models).** Good, because it is large. Bad, because its licence ODbL asks for the same licence for what is made from it.
- **Asking Wikidata while the service runs.** Good, because it is always new. Bad, because a stranger could then change what people choose, and generations and concepts come along.

## Price

New models are missing until somebody adds them. The list was read through by hand once, so single entries can be wrong or missing.

## Look again when

People ask for missing models more often than once a month, or years and generations are needed too.
