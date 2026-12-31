# The rules behind the days and prices of papers

`GET /garage/v1/cars/{carId}/paper-proposal` answers what follows from these rules, and `GET /garage/v1/insurers` names insurers. Nothing is stored, and a paper that is saved later is not compared with them. They hold for cars and vans up to 3.5 t. **Not covered:** taxis, campers, ambulances, motorcycles, trailers and vehicles over 3.5 t.

All sources were read for ticket #293. "Read on" is the day; whoever reads one again changes it.

| What | Rule | Source | Read on |
| --- | --- | --- | --- |
| Vignette, sorts | A year, three months (quarter) or one month from the first day; a week is 7 calendar days with it. A weekend is from Friday 12:00 to Sunday 23:59 of the same week | Art. 4 of the [regulation about toll](https://cdn.tollpass.bg/static/media/cms/fsclzcei/naredba__taksuvane.pdf), state of 2019 | 2026-12-31 |
| Vignette for one day | Exists since 2026-02-03 | Art. 10a of the [roads act](https://www.sars.gov.bg/wp-content/uploads/2025/10/%D0%97%D0%B0%D0%BA%D0%BE%D0%BD-%D0%B7%D0%B0-%D0%BF%D1%8A%D1%82%D0%B8%D1%89%D0%B0%D1%82%D0%B0.pdf) | 2026-12-31 |
| Vignette for one day, its end | Good for 24 hours from the chosen date and hour | The official seller [A1](https://www.a1.bg/e-vinetki) | 2026-12-31 |
| Vignette, prices from 2025-05-01 to 2026-07-31 | Day 4.09 (from 2026-02-03), weekend 5.11, week 7.67, month 15.34, quarter 27.61, year 49.60 euro | Price list of [A1](https://www.a1.bg/e-vinetki) | 2026-12-31 |
| Vignette, prices from 2026-08-01 | Day 5.30, weekend 6.60, week 10.00, month 19.90, quarter 35.90, year 64.50 euro | [Report of the ministry](https://www.mrrb.bg/static/media/ups/articles/attachments/1_doklad_PMSc7da292259fd018bd19abe3318c396f2.docx), which is the proposal, and the price list of [A1](https://www.a1.bg/e-vinetki), which agrees | 2026-12-31 |
| Inspection | Before the end of the third and of the fifth year after the first registration as new, then every year | Art. 147, paragraph 3, item 1 of the [road traffic act](https://globi.bg/zdvp/chl-147); the same in [regulation N-32](https://www.sars.gov.bg/wp-content/uploads/2025/10/%D0%9D-32.pdf) | 2026-12-31 |
| Tax, two parts | Two equal parts, until 30 June and until 31 October of its year | Art. 60 of the [local taxes act](https://kik-info.com/normativna-baza/zakoni/zmdt/) | 2026-12-31 |
| Tax, the whole year at once | 5 % less until 30 April of its year | Art. 60 of the [local taxes act](https://kik-info.com/normativna-baza/zakoni/zmdt/) | 2026-12-31 |
| Insurance in parts | The contract says when the parts are due. When one is not paid, the insurer can end the contract, not earlier than 15 days after a written notice; when the policy says so, it ends by itself after at least 15 days from the day the part was due | Art. 368 of the [insurance code](https://www.guaranteefund.org/userfiles/thumbs/Documents/Noramtivna_uredba/KODEKS_za_zastrahovaneto_85_2023.pdf), state of 2023, found through a search | 2026-12-31 |
| Insurers | The ten largest general insurers of 2025. Any other name can be saved too | Their [premiums](https://rate.economic.bg/insurance2026/) | 2026-12-31 |
| ДаллБогг is not in the list | Its licence was withdrawn in 2026 | [Capital](https://www.capital.bg/biznes/finansi/2026/06/09/4923099_totalnata_shteta_dallbogg_kfn_otne_licenza_na/) | 2026-12-31 |

## How the days are counted

"Some months from a day" ends on the day before the same day of the later month. When that month has no such day, it ends on its last day: a month from 31 January ends on 28 February. This is our reading of the rules (`PeriodDO`).

- **Vignette.** The price is the one in force on the first day, and there is none for a day before the first price we know. A weekend asked for from Monday to Thursday begins on the coming Friday. One day that begins at midnight, or at a time nobody said, ends on the same day.
- **Inspection.** Volan knows only the year of the car, not the day of its first registration. A passed one is good for two years when it was done at most 3 calendar years after the year of the car, otherwise, and without a year, for one.
- **Tax.** For the year of the chosen day. When 30 April has passed in Bulgaria, the whole year is due on 30 June without a discount.
- **Insurance.** One year, with the parts at equal distances from the first day. That is only the usual contract.

## What could not be confirmed

- The number of the act in the State Gazette with the prices of 2026-08-01. The pages of bgtoll.bg and lex.bg refuse automatic readers.
- The text of the insurance code itself: the page could not be opened, only found through a search. No source was looked up for the length of one year.
- An official list of who sells the insurance (Гражданска отговорност).
- Since when the days of the tax and its discount hold. Every earlier year gets the same ones.
- The end of a passed inspection can be too late when it was not done near its last day, for example when a car of 2024, registered in January 2024, goes to its first inspection only in December 2027. The paper from the station has the right day.
- A car bought during the year pays its tax within two months ([art. 60](https://kik-info.com/normativna-baza/zakoni/zmdt/), read on 2026-12-31). Volan does not know when it was bought, so the person changes the days.

## When a rule changes

Change the class, its test and the row above with its link and day. Old entries stay, because people also enter older papers.

| What changed | Class in `bm/` | How |
| --- | --- | --- |
| A price of a vignette | `VignettePriceBA` | One more line with the first day of the new price |
| How long a vignette is good, a new sort | `VignetteProposalBA` | A new sort is also a value of `VignetteSort` and of the contract |
| The days or the discount of the tax | `TaxProposalBA` | One more line with 1 January of the first year |
| When a car is inspected | `InspectionProposalBA` | Its rule has no entries by day yet |
| In how many parts something is paid | `ProposalChoicesBA`, `InsuranceProposalBA`, `TaxProposalBA` | Also in the contract |
| An insurer | `InsurerBF` | In the order of the alphabet |
