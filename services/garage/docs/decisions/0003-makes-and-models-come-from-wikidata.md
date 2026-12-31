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

The list was read from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) (licence CC0) on 2026-12-31. It is in the script `V011.00__first_makes_and_models.sql`: 178 makes and 2,801 models. 169 makes and 2,253 models have the number of their entry in Wikidata.

The script holds the list as text, one line for each entry, and one statement for each table reads it. As 2,979 rows of `VALUES` it repeated the same SQL on every line, and SonarQube counted that as copied lines. A later script with a few entries uses plain `VALUES`.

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
- **Added without a number:** models that people know and that were not found in Wikidata under that name, or only as a page that lists several meanings. Wikidata can have some of them under another name; the number can be added later
- **Corrected:** `Q898118`, called "Audi MP01" in English, is the Audi 100. Bulgarian and short names were written by hand
- **Two cars of Saab** have the same name when hyphens do not count, the 9-5 and the 95 of 1959. The old one is called "95 (1959)"

To find cars with two names, the labels and other names of every number in Wikidata were compared with the names of the same make. Models without a number were compared only by reading, and so were names that hold another name of the make, and families that stand beside their own numbers. Each pair was then decided with this table. **Read it from the top: the first row that fits decides.**

| | Two names | Entries | Examples |
| --- | --- | --- | --- |
| 1 | Only one of them was used for new cars in Europe, the other is what the same car is called elsewhere | One, with the name used in Europe. Two when the other name also had different cars that are brought here | One: Honda Jazz and Fit, Nissan Navara and Frontier, Mitsubishi ASX and Outlander Sport, Kia Optima and K5. Two: Ford Kuga and Escape, Nissan Sunny and Sentra |
| 2 | One is the name or code of a family, the other the number or engine on its cars | One, with the family. Where no family is in the list, each number is an entry | One: Rover P6 and 2000, BMW 02 Series and 2002, Lada Samara and 2109, Ferrari 365 and Daytona, ARO 24 and 244, UAZ 452 and 3741, UAZ 469 and 3151, Maserati Biturbo and 222, Volvo 260 and 262C. No family: Lada 2104 to 2107, Škoda 105 and 120, Mercedes-Benz 200 and 220 |
| 3 | Europe used both at the same time for the same car, in different countries | One. Two when each name also had cars that the other never had | One: Renault Symbol and Thalia, Rover 100 and Metro, Mitsubishi Pajero and Shogun. Two: Ford Taunus and Cortina |
| 4 | Different models, versions or bodies that were sold beside each other, or only one of the two is electric. An old generation that is sold out beside its successor does not count | Two | Audi A3 and S3, Fiat Bravo and Brava, Renault Espace and Grand Espace, Great Wall Hover and Hover H6, Great Wall Steed 5 and Steed 6, Moskvich 3 and 3e, Renault 5 and 5 E-Tech Electric |
| 5 | The car was renamed, and nothing but the name changed that day | One, with the newer name or the better known one | Infiniti FX and QX70, Citroën C4 Picasso and C4 SpaceTourer, Volvo C40 and EC40, Ora Funky Cat and 03 |
| 6 | The name changed with a facelift or with the generation that took the place of the old one, and one name is the other with a word or a sign added | One | Opel Crossland and Crossland X, Audi e-tron and Q8 e-tron, DS 4 and N°4, Fiat Punto and Grande Punto, Suzuki Vitara and Grand Vitara, Toyota Aygo and Aygo X, Toyota Corolla Verso and Verso, Volkswagen Beetle and New Beetle, Citroën C5 and C5 X, Chery Tiggo and Tiggo 3, Great Wall Hover, Hover H3 and Hover H5, Great Wall Steed and Steed 5, Alfa Romeo Alfetta GTV and GTV |
| 7 | Every other pair: the name changed with a facelift or a generation and is a different one, also when only a letter or a number differs | Two: the car and its papers carry only one of them | Volkswagen Vento, Bora and Jetta, Hyundai Lantra and Elantra, Kia Magentis and Optima, Rover 200 and 25, Mercedes-Benz M-Class and GLE, Citroën GS and GSA, Chevrolet Kalos and Aveo, Jaguar Mark X and 420G |

A name that a maker used again for a car of another kind is not a facelift or a successor: Mitsubishi Eclipse and Eclipse Cross, Opel Zafira and Zafira Life, and the truck Opel Blitz and the small van Bedford Blitz are two entries by row 7. An estate or a van that keeps the name of its model is a body and no entry: Dacia Logan MCV, the Honda Aerodeck, which is an Accord or a Civic, and the Fiat 147 Panorama from Brazil, which Europe bought as 127 Panorama.

**When a number is a family (row 2):** when the whole range is called by it. ARO 24 is the range of the 240 to 244. The UAZ 452 and 469 got new numbers for each body or version in 1985 and stayed the same cars for everybody. A number of one car beside its sisters is no family, so each stays an entry: Lada 110, 111 and 112, Dacia 1310 and 1410, GAZ 21 and 22 Volga. The TVR Tasmin was sold as 200 and as 280i. The 350 was called Tasmin only in its first year, and the 390 and the later numbers came when TVR had dropped the name, so each number from 350 on is an entry. The UAZ Hunter took the place of the 469 with a name of its own, so row 7 fits.

Five pairs and one group are decided against the table, because it would mislead the owner or could not be undone: an entry can be added later, but never removed.

- **Subaru XV and Crosstrek** are one entry, against row 7: Europe sold the first two generations as XV and the third as Crosstrek. North America called the earlier ones Crosstrek too (at first XV Crosstrek), and Wikidata has one entry for all
- **Nissan 200SX and Silvia** are one entry, against row 7: Europe sold the generation S12 as Silvia, and the two after it as 200SX. In Japan those two were called Silvia too, and they are brought here under that name, so for them both names are right
- **Suzuki SX4 and S-Cross** are two entries, against row 6: the S-Cross was called SX4 S-Cross at first, and many count it as the second SX4. But Suzuki announced it as a new model and not as a replacement, and later dropped "SX4" from its name. The owner of one does not look for the other
- **Hyundai S-Coupé and Coupé** are two entries, against row 6: the Coupé took the place of the S-Coupé in 1996, but it is a larger car on another base, and nobody calls one by the name of the other
- **Ford Tourneo and Tourneo Custom** are two entries, against row 6: the range was split, like Transit and Transit Custom. The Tourneo is the Transit for passengers, the Tourneo Custom is the Transit Custom for passengers
- **The numbers of Mercedes-Benz beside its classes** (280, 500 or 560 beside S-Class and SL-Class) stay, against row 2: until 1993 the car and its papers say 500 SE, after that S 500. One number was also in several classes, such as 500 SE, 500 SL and 500 E, and a search name belongs to one entry only

Three more cases need a word:

- **Rover 3500** was the name of the P6 and of the SD1, and a search name belongs to one entry only. It is with the P6, whose cars were sold only as 2000, 2200 and 3500. The SD1 is known by its code and has 2300, 2400 and 2600
- **Mitsubishi RVR** was the name of two cars. It is a search name of the Space Runner, because that is the RVR that is brought here from Japan; the later one is the ASX
- **Lada Riva** is the name for export of the 2104, 2105 and 2107. These three stay, and Riva is a search name of the 2107, whose number in Wikidata has it too

**Mitsubishi Delica** stays beside L300, L400 and Space Gear by row 1: in Japan it is the name of all three and of later ones.

A key MUST NOT be changed, removed or used for something else. A name may be corrected, and an entry may be added, each with one more script; [how](../../agents/playbooks/car-list.md).

## Rejected

- **[global-car-models](https://github.com/serhatkildaci/global-car-models).** Good, because it is ready to use. Bad, because Moskvich, Trabant, Wartburg, GAZ, ZAZ, Zastava and Great Wall are missing, and it does not say where its data comes from.
- **[vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models).** Good, because it is large. Bad, because its licence ODbL asks for the same licence for what is made from it.
- **Asking Wikidata while the service runs.** Good, because it is always new. Bad, because a stranger could then change what people choose, and generations and concepts come along.

## Price

New models are missing until somebody adds them. The list was read through by hand once, so single entries can be wrong or missing.

## Look again when

People ask for missing models more often than once a month, or years and generations are needed too.
