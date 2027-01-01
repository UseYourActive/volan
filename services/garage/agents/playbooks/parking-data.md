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
   - `season` only when the hours differ within the year, and then the seasons of a zone hold each day of the year exactly once: `{"firstDay": "10-01", "lastDay": "04-30"}`, month and day, both included; it can go over New Year
   - `key` of a new city: small Latin letters and hyphens, for ever
4. Set `checkedOn` to the day on which you compared, in each zone you compared and in no other. Also when nothing had changed: that is what makes the entry fresh again. `checkAgainFrom` is worked out from it and never written.
5. Correct the table in `ParkingResourceTest` by hand, from the page and not from the file.
6. In the pull request: the address, the day, and what the page says for each value you changed.

## Burgas: where its values stand

The operator, ОП „Транспорт“ of the municipality, spreads them over several pages, so open all of them. The file names the one with the rules.

| Value | Blue zone | Green zone |
| --- | --- | --- |
| Hours and price | [Rules](https://www.transportburgas.bg/bg/%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B2-%D0%BF%D0%BB%D0%B0%D1%82%D0%B5%D0%BD%D0%B8-%D0%B7%D0%BE%D0%BD%D0%B8-%D0%B3%D1%80%D0%B0%D0%B4-%D0%B1%D1%83%D1%80%D0%B3%D0%B0%D1%81) | [Rules](https://www.transportburgas.bg/bg/%D0%BF%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0-%D0%B2-%D0%B7%D0%B5%D0%BB%D0%B5%D0%BD%D0%B0-%D0%B7%D0%BE%D0%BD%D0%B0-%D0%B3%D1%80%D0%B0%D0%B4-%D0%B1%D1%83%D1%80%D0%B3%D0%B0%D1%81) |
| Number and price of one message | [SMS, blue](https://www.transportburgas.bg/bg/%D0%BF%D0%B0%D1%80%D0%BA%D0%B8%D1%80%D0%B0%D0%BD%D0%B5-%D1%87%D1%80%D0%B5%D0%B7-sms-%D1%81%D0%B0%D0%BC%D0%BE%D1%82%D0%B0%D0%BA%D1%81%D1%83%D0%B2%D0%B0%D0%BD%D0%B5) | [SMS, green](https://www.transportburgas.bg/bg/%D0%B7%D0%B5%D0%BB%D0%B5%D0%BD%D0%B0-%D0%B7%D0%BE%D0%BD%D0%B0-%D1%81%D0%BC%D1%81-%D1%82%D0%B0%D0%BA%D1%81%D1%83%D0%B2%D0%B0%D0%BD%D0%B5) |
| Free on public holidays | "Working days" in the rules | [Summer of 2026](https://www.transportburgas.bg/bg/%D0%B7%D0%B5%D0%BB%D0%B5%D0%BD%D0%B0-%D0%B7%D0%BE%D0%BD%D0%B0-%D1%81%D1%82%D0%B0%D1%80%D1%82%D0%B8%D1%80%D0%B0-%D1%81-%D0%BB%D1%8F%D1%82%D0%BD%D0%BE%D1%82%D0%BE-%D1%81%D0%B8-%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D0%BD%D0%BE-%D0%B2%D1%80%D0%B5%D0%BC%D0%B5-%D0%BE%D1%82-02052026) |

- Neither these pages nor the [questions about the blue zone](https://www.transportburgas.bg/bg/%D1%87%D0%B5%D1%81%D1%82%D0%BE-%D0%B7%D0%B0%D0%B4%D0%B0%D0%B2%D0%B0%D0%BD%D0%B8-%D0%B2%D1%8A%D0%BF%D1%80%D0%BE%D1%81%D0%B8) name a longest stay, so `mostMinutes` is left out.
- The summer of 2026 was announced from 2 May, while the rules say 1 May each year. Both are true: 1 May is a public holiday and free.
- The price: courts cancelled the one decided in February 2025, [finally in February 2026](https://bntnews.bg/news/vas-otmeni-okonchatelno-poskapvaneto-na-cenata-za-parkirane-v-sinyata-zona-v-burgas-1377275news.html). In March 2026 a court [suspended the next decision](https://www.iskra.bg/sadat-otmeni-aktualnite-tseni-na-sinyata-zona-v-burgas-vapreki-pozitsiyata-na-mihail-hadzhiyanev/), of October 2025. On 28 April 2026 the council [decided 1.00 euro again](https://burgascouncil.org/sites/default/files/2026-05/za-sayta-37-sayt.pdf), points 2.1.1 and 2.2.1. In May 2026 the governor of the region [asked for the reasons](https://www.iskra.bg/sled-zhalba-sreshtu-reshenieto-za-zonite-oblastniyat-upravitel-poiska-palna-finansova-obosnovka/). No later ruling was found on 2027-01-01, and the operator named 1.00 euro on that day. Look here first when it is checked again.

## Zones that stay out

Looked up on 2027-01-01. A zone moves into the file when each missing value stands on a page of the city, its council or its operator.

| Zone | What is missing | Where one looked |
| --- | --- | --- |
| Plovdiv, blue | The price in euro, and when it closes: search results quote `plovdiv.bg` with 17:30 and with 18:30, and with 2 leva. They quote the number 1332 too | `plovdiv.bg` answers programs with 403, so its [page about parking by SMS](https://www.plovdiv.bg/en/sms-parking/) was seen only as quoted by a search: open it in a browser. [parkingplovdiv.com](https://www.parkingplovdiv.com/) says 1.02 euro, Monday to Saturday 08:30 to 18:30 and at most 4 hours, but not whose page it is. [plovdivtravel.org](https://plovdivtravel.org/bg/plan-your-trip/parking/) says the same price and hours, and calls itself independent |
| Plovdiv, green | Number, price and hours. Both pages to the right say that it is the quarter Kapana and only for people who live there, so there may be nothing to pay by message | [parkingplovdiv.com](https://www.parkingplovdiv.com/), [plovdivtravel.org](https://plovdivtravel.org/bg/plan-your-trip/parking/), and searches limited to `plovdiv.bg`, which found no page about it |

## Known mistakes

- Setting a new `checkedOn` without having opened the page. Then nobody looks again for 180 days.
- Copying the price of a news report about a plan. It says what somebody wanted, not what holds.
- Hours over midnight. The file cannot say them, because a zone closes later on the same day; that needs a change of the contract first.
- A new colour of a zone. It is a new value in an answer and can break clients: a change of the contract, not of the data.

## Check

`mvn -B -ntp test -pl app -am -Dtest='Parking*Test' -Dsurefire.failIfNoSpecifiedTests=false`, then `node tools/checks/quick.mjs` in the root folder. The first one refuses unknown and missing fields, a number that is used twice, closing before opening, a day of the year in two seasons or in none, and a day in the future. Whether the values are true only you can see.
