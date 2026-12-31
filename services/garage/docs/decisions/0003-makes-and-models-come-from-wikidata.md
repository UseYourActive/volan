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

The list was read from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) (licence CC0) on 2026-12-31. It is in the script `V011.00__first_makes_and_models.sql`: 178 makes and 2,828 models. 169 makes and 2,270 models have the number of their entry in Wikidata.

Wikidata only proposed. This query, for the kinds `Q3231690` (car model) and `Q59773381` (car model series), gave 8,704 entries; names, brand (`P1716`), manufacturer (`P176`) and year were asked for in groups of 400, because one query for everything ends after 60 seconds:

```sparql
SELECT DISTINCT ?item ?links WHERE {
  ?item wdt:P31 wd:Q3231690 ; wikibase:sitelinks ?links .
  FILTER(?links >= 3)
}
```

What was done by hand:

- **Left out:** generations ("Audi A8 D4", "Toyota Carina E", "Volkswagen T3"; the last two are search names), concepts, racing cars, trucks, motorcycles, cars from before about 1960, and models that were sold only in Asia or America. Some American and Japanese ones that people bring to Europe themselves stayed
- **Put together:** a car with two names is one entry, and the other name is a search name; see the next table. Engines and doors are search names too where people say them: Lada Samara has "2108" and "2109", Rover 200 has "214"
- **Added without a number:** models that people know and Wikidata does not have under that name, or only as a page that lists several meanings
- **Corrected:** `Q898118`, called "Audi MP01" in English, is the Audi 100. Bulgarian and short names were written by hand
- **Two cars of Saab** have the same name when hyphens do not count, the 9-5 and the 95 of 1959. The old one is called "95 (1959)"

To find cars with two names, the labels and other names of every number in Wikidata were compared with the names of the same make. Models without a number were compared only by reading. Each pair was then decided like this:

| Two names | Entries | Examples |
| --- | --- | --- |
| The same car has another name in another country | One, with the name used in Europe | Honda Jazz and Fit, Nissan Navara and Frontier, Mitsubishi ASX and Outlander Sport, Renault Symbol and Thalia, Kia Quoris and K9, Kia Optima and K5 |
| The car got a new name and stayed the same | One | Infiniti FX and QX70, Citroën C4 Picasso and C4 SpaceTourer |
| A name only adds something to the model for a generation or a facelift | One | Opel Crossland X, Grandland X and Mokka X, Ford Focus C-Max, Suzuki SX4 S-Cross, Toyota Carina E and Carina II, Volkswagen T1 to T6 |
| Both names were sold in Europe, each for another generation or after a facelift | Two: the car and its papers carry only one of them | Volkswagen Vento, Bora and Jetta, Hyundai Lantra and Elantra, Kia Magentis and Optima, Rover 200 and 25, Mercedes-Benz M-Class and GLE |
| Each name also had cars that the other never had | Two | Ford Taunus and Cortina, Ford Kuga and Escape, Nissan Sunny and Sentra |
| Versions and bodies that were sold beside each other under names of their own | Two | Audi A3 and S3, Fiat Bravo and Brava, Renault Espace and Grand Espace, Citroën Dyane and Acadiane |
| Numbers of a type that are the name on the car | Two | Lada 2104 to 2107, Škoda 105 and 120, Dacia 1300 and 1310 |

Four cases do not fit without a word:

- **Subaru XV** is one entry with Crosstrek, although the newest one is called Crosstrek in Europe too: elsewhere all of them had that name, and Wikidata has one entry for both
- **Mitsubishi RVR** was the name of two cars. It is a search name of the Space Runner, because that is the RVR that is brought here from Japan; the later one is the ASX
- **Lada Riva** is the name for export of the 2104, 2105 and 2107. These three stay, and Riva is a search name of the 2107, whose number in Wikidata has it too
- **Mitsubishi Delica** stays beside L300, L400 and Space Gear: in Japan it is the name of all three and of later ones

A key MUST NOT be changed, removed or used for something else. A name may be corrected, and an entry may be added, each with one more script; [how](../../agents/playbooks/car-list.md).

## Rejected

- **[global-car-models](https://github.com/serhatkildaci/global-car-models).** Good, because it is ready to use. Bad, because Moskvich, Trabant, Wartburg, GAZ, ZAZ, Zastava and Great Wall are missing, and it does not say where its data comes from.
- **[vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models).** Good, because it is large. Bad, because its licence ODbL asks for the same licence for what is made from it.
- **Asking Wikidata while the service runs.** Good, because it is always new. Bad, because a stranger could then change what people choose, and generations and concepts come along.

## Price

New models are missing until somebody adds them. The list was read through by hand once, so single entries can be wrong or missing.

## Look again when

People ask for missing models more often than once a month, or years and generations are needed too.
