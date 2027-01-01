# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| WEB-001 | A member MUST be able to add, change and archive a car with a phone and with a desktop | `journey` |
| WEB-002 | Everything MUST work with the keyboard and pass the automatic accessibility check, light and dark | `cars`, `focus` |
| WEB-003 | A failure MUST NOT look like an empty list | `cars-page` |
| WEB-004 | A text of a server MUST NOT reach the page as it is | `cars` |
| WEB-005 | A second click after a lost answer to "add a car" MUST send the same key, so that the service recognises the car | `cars` |
| WEB-006 | A token MUST NOT be kept where another script can read it later | `frame` |
| WEB-007 | Every text MUST exist in every language, and a choice MUST be remembered | `language` |
| WEB-008 | An error in a browser MUST reach the logs of the project without personal data | `error-reports` |
| WEB-009 | A page with 1,000 cars SHOULD answer a click within a second on a slow computer | `speed` |
| WEB-010 | Somebody whose account is not invited MUST read so in their language and be able to choose another account | `sign-in` |
| WEB-011 | A member MUST be able to add a car and find it in their list, with a phone and with a desktop | `cars` |
| WEB-012 | A second try after a lost answer MUST NOT add a second car | `new-car-page` |
| WEB-013 | A member MUST be able to open and change their car, and a refused change MUST keep everything typed | `cars` |
| WEB-014 | A car MUST be archived only after a clear yes, and MUST be found among the archived cars and brought back from there | `cars` |
| WEB-015 | A phone MUST be able to put the client on its home screen, where it opens without the bar of the browser | `frame`, `home-screen` |
| WEB-016 | What was typed into a form for something new MUST be there again after the sign-in ran out, and only for the same person | `cars`, `draft` |
| WEB-017 | On the page of a car, "today", "tomorrow" and the number of days to the end of a paper MUST count the days on the calendar of the person, also just before and after midnight | `papers`, `papers-section`, `day` |
| WEB-018 | A member MUST be able to add, renew, change and delete the papers of their car, and MUST be asked before one is deleted | `papers` |
| WEB-019 | Papers that could not be read MUST NOT look like missing papers | `papers`, `papers-section` |
| WEB-020 | A member MUST be able to note, change and delete the fills of their car with a phone and with the keyboard alone, and an amount MUST be understood with a comma and with a point | `fuel`, `new-fill-page`, `decimal` |
| WEB-021 | A fill without a consumption MUST say why in words, never with 0. While the reason depends on older fills that are not shown yet, it MUST say that the consumption cannot be calculated | `fuel-page`, `fills-of-car` |
| WEB-022 | A cell of a CSV file that can be read in two ways, such as `03/04/2024` or `1,234`, MUST NOT be decided without the person, and what cannot be read for certain MUST be reported | `days`, `numbers`, `rows` |
| WEB-023 | A member MUST be able to note, change and delete the expenses of their car with a phone and with the keyboard alone | `expenses`, `new-expense-page`, `edit-expense-page` |
| WEB-024 | The service history MUST show only maintenance, repairs and tyres, and its address MUST open it again after a reload and with the back button | `expenses`, `expenses-page` |
| WEB-025 | A month whose expenses are not all shown yet MUST say so and MUST NOT show a sum | `expenses-page` |
| WEB-026 | Somebody MUST stay signed in when the access token ends, as long as the sign-in still knows them | `renewal`, `sign-in` |
| WEB-027 | The pages, the language, the name of the person and signing out MUST be reachable from every page for somebody who is signed in, at the left of a wide window and at the bottom of a phone, and the end of every page MUST be free of the menu | `menu` |
| WEB-028 | The first page after signing in MUST show the papers of all cars, what ends soonest first, and MUST say in a word, not by colour alone, what has ended, what ends within 30 days and for which part a payment is due | `deadlines`, `deadlines-page`, `frame` |
| WEB-029 | A car MUST be named with the kinds of which it has no paper, and somebody without cars MUST read what to do first | `deadlines`, `deadlines-page` |
| WEB-030 | The days left on the page of what ends next MUST be those of the service, and MUST be asked for again when the page is looked at on a new day | `deadlines-page` |
| WEB-031 | After a reload, one press of "back" MUST lead to the page before, however often the page was reloaded | `back`, `reload`, `sign-in` |
| WEB-032 | What a car costs MUST be shown with the sum, the kinds, the months and the cost for each kilometre of the service, and the client MUST NOT add up anything for it | `costs-page` |
| WEB-033 | Without two different readings of the kilometres the page MUST say what is missing for the cost for each kilometre, never with 0 | `costs`, `costs-page` |
| WEB-034 | Every number the bars of the months show MUST stand in a table that a screen reader reads, and the bars of ten years MUST fit on a phone without moving sideways | `costs`, `costs-page` |
| WEB-035 | The chosen time of the costs MUST be in the address, and a late answer for another time MUST NOT be shown | `costs`, `costs-page` |
| WEB-036 | The forms of a vignette and of an inspection MUST show at most five fields before "More" and none for the kind, MUST fill what follows from a choice only where the person has typed nothing else, MUST NOT show or save a proposal for an earlier choice as that for the last one, also after a reload, MUST say so when they cannot tell whether the stored values of a changed paper still fit, and MUST work without a proposal | `vignette-form`, `inspection-form`, `papers` |
| WEB-037 | Make and model MUST be chosen from the lists of the service, found by typing in Latin or Cyrillic letters and with the keyboard alone. Any other text MUST be explained at its field and MUST NOT be sent, except one the car has from before the lists, as long as it is not changed. Without the lists everything else MUST still be saved, and the report of a missing entry MUST NOT name anything else about the car | `car-form`, `cars`, `list-search` |
| WEB-038 | The forms of an insurance and of a tax MUST show at most five fields before "More" and none for the kind, MUST show the proposed days while "More" is closed, MUST keep a day that was typed by hand, MUST save an older paper without parts until the person chooses a number, and MUST work without a proposal and without the list of insurers | `insurance-form`, `tax-form`, `papers` |
| WEB-039 | On the page of a car every part of an insurance or a tax that is not paid MUST be shown with its day and MUST be marked as paid without loading the page again; a refused mark MUST leave the part open and say why, and an archived car MUST show its parts without that button | `papers-section`, `papers` |
| WEB-040 | The open reminders MUST stand above what ends next, the soonest first, and their number in the menu of every page, also as a word for a screen reader. Without any there MUST be neither | `reminders`, `reminders-section`, `menu` |
| WEB-041 | Reminders that could not be read MUST NOT look like "no reminders", and what ends next MUST still be shown | `reminders`, `reminders-section` |
| WEB-042 | "Seen" and "Paid" MUST take a reminder away without loading the page again; when the service refuses, it MUST stay and say why | `reminders`, `reminders-section` |
| WEB-043 | Reminders MUST be read again when the page is looked at again, but at most once a minute for that reason, and after a car or a paper was changed in the client | `reminders-section` |
| WEB-044 | The page of a car MUST begin, below its name, with the number of days to the end of the paper that ends next, or since it ended. A paper that ends within 30 days or has ended MUST be named so in a word, and only then the number has the accent. A tax whose parts are all paid is not counted. While the papers load, the place of the number MUST say so, on a phone without scrolling | `ends-next`, `papers` |
| WEB-045 | The line of twelve months MUST show every current paper that ends in this time or has ended, each with a name that can be read also when four end within one week on a phone; it MUST NOT be read by a screen reader, because the rows below say the same | `ends-next`, `papers` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
