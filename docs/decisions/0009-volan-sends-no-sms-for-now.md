---
status: proposed
date: 2027-01-01
---
# Volan sends no SMS for now: e-mail and the app remind

## Problem

The owner wants reminders by SMS too, and everything has to be free: "for the sms if it costs we will see, keep it optional" (2027-01-01). Until now nobody had looked up which ways there are. This record compares them, so that the owner can say yes or no in [#600](https://github.com/UseYourActive/volan/issues/600).

**In short:** the only free way that can reach all three Bulgarian networks is the owner's own phone, and it has [limits of its own](#rejected). With a provider, a year costs about 3 to 14 € for one person with one car, and about 32 to 141 € for five people with two cars each, before VAT. The recommendation is no SMS for now. If the answer is yes: BudgetSMS, after [two questions](#if-the-answer-is-yes).

## What matters

1. Free, or a price the owner says yes to
2. A private person without a company can be a customer
3. Personal data stays in the EU, or this record says what leaves it
4. It arrives at the three Bulgarian networks: A1, Vivacom and Yettel
5. Little to operate

## Decision

Proposed; it holds when the owner has answered in #600.

- Volan sends no SMS. The service `notifications` (planned in [#588](https://github.com/UseYourActive/volan/issues/588)) MUST NOT get an SMS provider, and no page MUST show SMS as a way, until the owner has said yes with a provider and a most for each month.
- The app MUST NOT ask for the permission `SEND_SMS`, as epic [#2](https://github.com/UseYourActive/volan/issues/2) says already.

Why: e-mail and the app are planned as free ways and need no further contract. An SMS adds something only for a person who has neither at hand, and nobody is known yet who needs it.

### The providers compared

All pages were read on 2027-01-01. Nobody made an account or sent a message, so what stands here is what the pages say. "Not found" names the place that was searched. Prices are without VAT.

| | Twilio | BudgetSMS | 46elks | seven.io |
| --- | --- | --- | --- | --- |
| Seat | USA; the contract in Europe is with [Twilio Ireland](https://www.twilio.com/en-us/legal/tos) | [Netherlands](https://www.budgetsms.net/privacy/) | [Sweden](https://46elks.com/terms) | [Germany](https://www.seven.io/en/company/privacy/) |
| One part to Bulgaria | [$0.1466](https://www.twilio.com/en-us/sms/pricing/bg), that is 0.1385 € | [0.092 € Vivacom, 0.093 € A1, 0.10 € Yettel](https://www.budgetsms.net/sms-gateway-pricing/bg/bulgaria/) | [0.22 €](https://46elks.com/pricing/bg-eur) | [0.1074](https://www.seven.io/en/full-sms-pricelist/). The list names no currency; Germany has 0.075 there, as the [page in euro](https://www.seven.io/en/prices/) |
| **May a private person be a customer?** | **Not for private reminders:** a person without a company can be verified with an [individual profile](https://www.twilio.com/docs/trust-hub/profiles), with a photo of an identity card and a selfie. But the [terms](https://www.twilio.com/en-us/legal/tos) say at their start, for every country: "The services are intended for business use or use in connection with an individual's trade, craft, or profession only" | **Probably:** an account is checked by "who you are and, [for a company, the company details](https://www.budgetsms.net/faq/budgetsms-account/problems-my-account/why-does-my-account-need-to-be-verified/)". A sentence that says yes or no: not found in the [terms](https://www.budgetsms.net/terms/), the [sign-up](https://www.budgetsms.net/signup/) and the pages of the [FAQ](https://www.budgetsms.net/faq/) about accounts and payment | **Yes:** the [sign-up](https://46elks.com/register) asks whether the account is for "Me" or a "Company / organisation" | **No:** the offer is for "[professionals, freelancers, clubs, parties and religious communities](https://www.seven.io/en/prices/)" |
| Smallest amount to pay in | Not found: searched the [price page](https://www.twilio.com/en-us/sms/pricing/bg), the pages about the [trial](https://www.twilio.com/docs/usage/trials) and a web search. The help centre could not be read without a browser | Not found: searched the FAQ about [buying credit](https://www.budgetsms.net/faq/budgetsms-account/billing/purchase-credits/) and [ways to pay](https://www.budgetsms.net/faq/budgetsms-account/billing/which-payment-methods-can-i-use/) | Not found: searched [prices](https://46elks.com/pricing/bg-eur), [FAQ](https://46elks.com/faq) and [terms](https://46elks.com/terms) | To try it, [from 1 €](https://help.seven.io/en/billing/test-credit) |
| Fees for each month | None for a name as sender; [a number from $1.15](https://www.twilio.com/en-us/sms/pricing/bg) | [None for the account](https://www.budgetsms.net/faq/budgetsms-account/billing/other-costs/). For a name as sender its pages disagree, see below | [0 € for the API](https://46elks.com/pricing/bg-eur). Credit that is not used for 200 days [is lost](https://46elks.com/terms) (9.2) | [None](https://www.seven.io/en/prices/) |
| Where the data is | In Ireland, [when that region is chosen](https://www.twilio.com/docs/global-infrastructure/sms-eu-data-residency). Support staff outside the EU may see it, and telephone companies may keep data outside the EU | [Netherlands](https://www.budgetsms.net/faq/privacy-and-security/protecting-privacy-and-security/data-storage/), messages for [about 90 days](https://www.budgetsms.net/faq/privacy-and-security/protecting-privacy-and-security/what-data-stored/). A question to its support may be worked on [outside the EEA](https://www.budgetsms.net/privacy/) (15), with numbers and texts it is about | [Own servers in Sweden](https://46elks.com/faq) | Not found: searched the [front page](https://www.seven.io/en/), [prices](https://www.seven.io/en/prices/) and [privacy page](https://www.seven.io/en/company/privacy/) |
| Sender | [A name](https://www.twilio.com/en-us/guidelines/bg/sms). Vivacom replaces a name that is not registered; a number is replaced too | [A name of up to 11 letters and digits](https://www.budgetsms.net/faq/messaging/sending-an-sms/use-as-senderid/); registration see below | [A name or a number](https://46elks.com/docs/send-sms). Rules for Bulgaria: not found there and in the [prices](https://46elks.com/pricing/bg-eur) | [An own sender](https://www.seven.io/en/prices/). Rules for Bulgaria: not found there |
| The three networks | [Vivacom](https://www.twilio.com/en-us/guidelines/bg/sms) is named; A1 and Yettel: not found there | [All three are named](https://www.budgetsms.net/sms-gateway-pricing/bg/bulgaria/) with prices | Not found: searched [prices](https://46elks.com/pricing/bg-eur), [FAQ](https://46elks.com/faq) and the [page about sending](https://46elks.com/docs/send-sms) | Not found: the [price list](https://www.seven.io/en/full-sms-pricelist/) has one price for the country |
| Free test messages | [100 SMS in 30 days](https://www.twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account), only to numbers that were confirmed | [Some credit](https://www.budgetsms.net/faq/messaging/getting-started/try-free-sms/) after the check of the account; how much: not found there | [2 €](https://46elks.com/llms.txt) for most new accounts, that is 9 parts | [0.50 €](https://help.seven.io/en/billing/test-credit), that is 4 parts |
| Can spending be limited? | Partly: at a balance of $0 the account [is suspended](https://www.twilio.com/docs/api/errors/20005). A [usage trigger](https://www.twilio.com/docs/usage/api/usage-trigger) reports an amount, but stops nothing by itself | Yes, by paying in little: [prepaid](https://www.budgetsms.net/faq/budgetsms-account/billing/which-payment-methods-can-i-use/), and without credit [nothing is sent](https://www.budgetsms.net/faq/budgetsms-account/billing/out-of-credits/) | Yes, by paying in little: [without credit a request fails](https://46elks.com/faq). A subaccount can also have a [most that it may use](https://46elks.com/docs/update-subaccount); a limit for each day or month: not found there | **Yes, for each day and each month:** a paid request over the [spending limit](https://help.seven.io/en/billing/spending-limits) is refused until the limit resets; at first no limit is set. It is also [prepaid](https://help.seven.io/en/billing/top-up-your-account), when the automatic top-up stays off |

**The open point of BudgetSMS.** Its [page for Bulgaria](https://www.budgetsms.net/sms-gateway-pricing/bg/bulgaria/) says "Sender ID registration: Not required" for international routes, and further down "Whitelisting is required", with "a setup fee and a monthly fee, per senderid, per operator". It names no amount. To register a name it asks for [the details of a company](https://www.budgetsms.net/faq/messaging/sending-an-sms/do-i-need-to-register-my-sender-id-for-a-country/). How much such fees can be shows another provider, [BulkGate](https://www.bulkgate.com/en/helpdesk/sms/text-sender-registration-bulgaria/): 20 € a month at A1, 55 € at Yettel and 20 € at Vivacom for a registered name, together 95 € a month, and it asks for the name and the page of a company. When asked, it instead replaces the name with a shared number, free of charge. With such fees SMS would be out of the question.

### What a year costs

How the numbers of messages were worked out, as the upper end for a car:

| Paper | Days it reminds of | Why |
| --- | --- | --- |
| Insurance in 4 parts | 4 | 3 parts and the end; the first part is paid when it begins |
| Tax in 2 parts | 2 | Both parts; it has no end of its own then |
| Inspection | 1 | The end |
| Vignette for a year | 1 | The end |
| **Together** | **8** | With the four times of [#566](https://github.com/UseYourActive/volan/issues/566): 8 × 4 = **32 messages** for a car and year |

It is less when a paper is renewed or a part is paid before its last reminder, or when a person switches times off.

The message counted here is an example, because the texts are not written yet. It names the longest of the four kinds of paper:

| Letters | Text | Length | Parts |
| --- | --- | --- | --- |
| Bulgarian | `Volan: Гражданската отговорност изтича след 7 дни, на 31.03.2027 г. Поднови я навреме.` | 86 | 2 |
| Latin | `Volan: Grazhdanskata otgovornost izticha sled 7 dni, na 31.03.2027 g. Podnovi ya navreme.` | 89 | 1 |

One SMS holds 160 Latin or 70 Bulgarian letters; a longer text is cut into parts of [153 or 67](https://www.twilio.com/docs/glossary/what-sms-character-limit). So the sums below hold for every text of up to 160 Latin letters, or of 71 to 134 Bulgarian ones. **Without its last sentence the Bulgarian text has 67 letters and is one part.** With texts of at most 70 letters, Bulgarian costs the same as Latin.

| | 1 person, 1 car | 5 people, 2 cars each |
| --- | --- | --- |
| Messages in a year | 1 × 1 × 32 = 32 | 5 × 2 × 32 = 320 |
| Parts, Latin letters | 32 × 1 = 32 | 320 × 1 = 320 |
| Parts, Bulgarian letters | 32 × 2 = 64 | 320 × 2 = 640 |

Parts times price, in euro and without VAT:

| Provider | Price of a part | 1 person, Latin: 32 | 1 person, Bulgarian: 64 | 5 people, Latin: 320 | 5 people, Bulgarian: 640 |
| --- | --- | --- | --- | --- | --- |
| Twilio, not for private use | 0.1385 | 4.43 | 8.86 | 44.32 | 88.64 |
| BudgetSMS, all at its highest price | 0.10 | 3.20 | 6.40 | 32.00 | 64.00 |
| 46elks | 0.22 | 7.04 | 14.08 | 70.40 | 140.80 |
| seven.io, not for private persons | 0.1074 | 3.44 | 6.87 | 34.37 | 68.74 |

- Dollars were changed with the [rate of the European Central Bank](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml) of 2026-12-31, 1 € = $1.0585: 0.1466 ÷ 1.0585 = 0.1385.
- With the Bulgarian VAT of [20 %](https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/index_en.htm) each sum is 1.2 times as high: the lowest is 3.84 €, the highest 168.96 €.
- Not in the sums: one or two parts for each person with the code that confirms the number, fees for a registered sender, and an amount that has to be paid in but is not used up.

### If the answer is yes

**BudgetSMS, at most 10 € a month.** It has the lowest price, keeps the messages in the Netherlands, names all three networks and is prepaid. 10 € pay for 83 parts with VAT, and five people with Bulgarian letters need 53 parts a month on average.

Before anything is paid, its answer to two questions has to be there in writing:

1. May a private person without a company be a customer?
2. Does a reminder to A1, Vivacom and Yettel need a registered sender, and what does that cost? If yes: does it arrive without fees when the operator replaces the sender?

Then one test message goes to each of the three networks with the free credit. When an answer is no, or brings fees for each month, 46elks is next, with the same test: it takes private persons and keeps its servers in Sweden, but costs about twice as much. Twilio comes last, because its terms are not for private use and staff outside the EU may see the data. seven.io is out as long as its offer is not for private persons.

**What a provider gets:** the telephone number, the kind of paper and the day; never a number plate, the number of a policy or a position. [The limits](../architecture/02-limits.md) say that no foreign service gets papers. So a yes to any provider is also a yes to this exception, and the limits have to be changed with it.

## Rejected

Rejected for now; the owner can choose another one in #600.

- **The Android app sends the SMS through the phone of the owner.** Good, because it needs no provider, no number leaves for a new service, and it is free where the contract includes SMS. Bad, because:
  - It helps only for a second number, and only while the phone is on and connected. Who has the app is reminded by the app anyway.
  - [Android](https://developer.android.com/reference/android/Manifest.permission#SEND_SMS) calls `SEND_SMS` "dangerous", so the person has to allow it, and "hard restricted": an app cannot hold it until the installer allows that.
  - [Google Play](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en) allows it to the app that is chosen for SMS, calls or as assistant, and to a list of exceptions. Reminders about papers are not on the list. Volan comes as a file and not from Google Play, so this rule does not bind it today, but it would close that way.
  - For apps from outside a store, Android 15 also restricts the permissions for SMS, [as 9to5Google reports](https://9to5google.com/2024/09/12/android-15-sideloaded-apps-restrictions/). The person then has to [allow restricted settings](https://support.google.com/android/answer/12623953) by hand, which Google advises only for developers one trusts. On a real phone this was not tried.
- **Twilio.** Good, because it gives 100 test messages and the owner's Notification-Microservice already has a sender for it. Bad, because its terms allow only business or professional use, which reminders about one's own car are not, it costs more than BudgetSMS, staff outside the EU may see the data, and Vivacom replaces the sender.
- **BudgetSMS.** Good, because it is the cheapest, keeps the messages in the Netherlands and names all three networks. Bad, because its pages do not say clearly whether a private person may be a customer and whether the sender costs a fee each month. It is the first choice after a yes.
- **46elks.** Good, because a private person can sign up, the servers are in Sweden, and there is no fee for each month. Bad, because it has the highest price here, nothing was found about the Bulgarian networks, and credit is lost after 200 days without use.
- **seven.io.** Good, because it is in Germany, 1 € is enough to try it, and it is the only one here for which a limit for each day and month was found. Bad, because its offer is not for private persons.
- **A free way through e-mail of a Bulgarian network.** Good, because Volan would only send an e-mail. Bad, because it does not bring the reminder to everybody:
  - **Yettel** still [describes one](https://www.yettel.bg/bg/uslugi/sobscheniya-i-informaciya/smse-mail-i-e-mailsms), on a page of 2025-10-31: an e-mail to `<number>@sms.yettel.bg`. But the person has to switch it on by SMS first, and then gets only a note with the address of the sender. To read the text they send an SMS to 1552, which costs as much as any SMS in their plan, and after 72 hours the text is gone. It takes Latin letters only.
  - **Vivacom:** not found. Searched its [list of pages](https://www.vivacom.bg/sitemap.xml) and the web. There is [sending by hand](https://www.vivacom.bg/pomosht/pomosht-za-my-vivacom/sms-izprashtane) in the customer portal, which is no way for a service.
  - **A1:** not found. Searched the web only, because `a1.bg` did not answer from the computer that did the search.

## Price

- Who has neither the app nor e-mail hears nothing from Volan.
- A phone without internet gets neither the e-mail nor the message of the app, but would get an SMS.
- The prices and rules here are of one day. After a yes they have to be read again.

## Look again when

- The owner says yes in #600: then a new record with the provider and the most for each month replaces this one
- Somebody who uses Volan has neither the app nor e-mail
- A reminder by e-mail or in the app was missed, and an SMS would have arrived
