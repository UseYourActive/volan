# Playbook: a make or model is missing or has a wrong name

Open this when a car cannot be chosen, or its name is wrong. The lists change only with a script; why, is in [decision 0003](../../docs/decisions/0003-makes-and-models-come-from-wikidata.md).

## Steps

1. Look whether it is there under another name: `grep -i "golf" db-migration/common/*.sql`. Then it only needs a search name.
2. Does it belong into the list? Passenger cars and vans up to 3.5 t sold in Europe since about 1960. One entry for all generations and bodies; what the maker sells under a name of its own is an entry. A second name of the same car is a search name; the table in the decision says when two names are one entry: read it from the top, the first row that fits decides. The pairs decided against it are listed below it. No concepts, racing cars, trucks or motorcycles.
3. Look for its number in [Wikidata](https://www.wikidata.org), and read the entry: some have a wrong name. Without an entry the number is `NULL`. Take no data from sources with another licence.
4. Write **one more script** with the next free version, as in the [playbook for the database](database-change.md). Never change an old one.
5. Key: small Latin letters, digits and single hyphens, at most 40 characters. It is for ever. Name: as the maker writes it, without the make.
6. Search names only where people say something else: the Bulgarian name, a short form, the name in another country.
7. Add the car to `aModelIsFoundByMakeAndName` in `MakeBFTest`.

```sql
-- The Skoda Example was missing, somebody asked for it in #123.
-- [jooq ignore start]
INSERT INTO t_model (make_key, model_key, name, search_names, wikidata_id) VALUES
('skoda', 'example', 'Example', '{"Екзампъл"}', NULL)
ON CONFLICT DO NOTHING;
-- [jooq ignore stop]
```

A wrong name or a further search name is an `UPDATE` of the row with this key; the key stays, also when it no longer looks like the name. Cars with this key show the new name by themselves. Keep the old name as a search name, unless another entry is called so: cars without a key are found only by what their owner typed.

## Known mistakes

- Without the two comments for jOOQ the build stops: its reader does not understand `ON CONFLICT` here, and it needs only the tables.
- A key that exists already: `ON CONFLICT DO NOTHING` then adds nothing and says nothing. Step 7 finds it.
- Two names that differ only in capitals, marks, spaces or hyphens, also in search names. `MakeBFTest` refuses them.

## Check

`mvn -B -ntp test -pl app -am -Dtest='Make*Test' -Dsurefire.failIfNoSpecifiedTests=false`, then `node tools/checks/quick.mjs` in the root folder. With `verify` in place of `test` the first command fails, because a part of the tests does not reach the limit for coverage.
