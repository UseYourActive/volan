# Playbook: the parking zones of a city

Open this when a city or zone is added, a price or an hour changed, or `checkAgainFrom` of a zone has come. All of it is data in `app/src/main/resources/parking/cities.json`; a new city needs no code.

## What counts as a source

Only a page of the city or of the operator of its zones counts for the short number and the hours, and `source` is its address. News, forums and other apps only show where to look. When the pages contradict each other or one is unclear, the zone stays out, or as it was, and the ticket says why.

A changed page is never copied without looking: a court can stop a new price, and another ruling can bring it back. The higher prices of Sofia were to hold from 5 January 2026. A court suspended them, [a ruling reported on 2026-01-29](https://bntnews.bg/news/supreme-administrative-court-reinstates-higher-parking-charges-in-sofia-with-retroactive-effect-1376530news.html) put them back, and [the final one, reported on 2026-03-24](https://bntnews.bg/news/court-stops-price-increase-for-paid-parking-zones-in-sofia-1385222news.html), stopped them. So look for the newest report, not only for any second one, that says which price is in force today.

## Steps

1. Open the `source` of the zone. Compare the number, the price of one message, the hours for each day, the longest stay and the holidays.
2. Prices are euro cents for one message, without what the operator adds for the message. A page that still names leva: divide by the fixed rate 1.95583 and round to the cent. So 2.00 leva are 1.02 euro and 1.00 leva is 0.51 euro. Look for a page or report that names the euro as well.
3. Write what the page says:
   - `number` is a text of 4 digits, used by one zone only
   - `hours`: one entry for days with the same times, `HH:mm`. A day in no entry is free
   - `mostMinutes` is left out when the city names no longest stay
   - `season` only when the hours differ within the year: `{"firstDay": "10-01", "lastDay": "04-30"}`, month and day, both included; it can go over New Year
   - `key` of a new city: small Latin letters and hyphens, for ever
4. Set `checkedOn` to the day on which you compared, in each zone you compared and in no other. Also when nothing had changed: that is what makes the entry fresh again. `checkAgainFrom` is worked out from it and never written.
5. Correct the table in `ParkingResourceTest` by hand, from the page and not from the file.
6. In the pull request: the address, the day, and what the page says for each value you changed.

## Known mistakes

- Setting a new `checkedOn` without having opened the page. Then nobody looks again for 180 days.
- Copying the price of a news report about a plan. It says what somebody wanted, not what holds.
- Hours over midnight. The file cannot say them, because a zone closes later on the same day; that needs a change of the contract first.
- A new colour of a zone. It is a new value in an answer and can break clients: a change of the contract, not of the data.

## Check

`mvn -B -ntp test -pl app -am -Dtest='Parking*Test' -Dsurefire.failIfNoSpecifiedTests=false`, then `node tools/checks/quick.mjs` in the root folder. The first one refuses unknown and missing fields, a number that is used twice, closing before opening and a day in the future. Whether the values are true only you can see.
