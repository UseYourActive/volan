# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone: those that begin with `ORD` belonged to the example of the blueprint. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| CAR-001 | A member MUST NOT learn anything about the car of another person | `CarResourceTest.nobodySeesTheCarOfAnother` |
| CAR-002 | Repeated clicks MUST NOT make a second car | `CarResourceTest.tenClicksAtTheSameMomentAreOneCar` |
| CAR-003 | Every change of a car MUST be told to the other services once and in order, also after a fault, and without anything the owner says about it | `CarResourceTest.theOthersHearOnceAboutEachCarAndOnlyWhoseItIs`, also after a fault: `OutageTest.whileTheQueuesAreAwayMembersNoticeNothingAndNoEventOfACarIsLost` |
| CAR-004 | A member MUST be able to open and change their car; the same content again MUST change nothing and tell nobody | `CarResourceTest.theOthersHearOnlyAboutARealChange` |
| CAR-005 | The year of a car MUST be from 1900 to next year | `CarResourceTest.aYearBeforeOrAfterThemIsRefused` |
| CAR-006 | A member MUST be able to archive their car and bring it back; an archived car MUST be only in the list of archived cars, and doing either again MUST change nothing and tell nobody | `CarResourceTest.archivingAndBringingBackTwiceIsLikeOnce` |
| CAR-007 | An archived car MUST NOT be changed until it is brought back | `CarResourceTest.anArchivedCarIsNotChanged` |
| CAR-008 | 95 of 100 requests about cars SHOULD be answered within 200 ms | `CarLoadTest` |
| PHN-001 | A phone told again MUST stay one phone, with the newest address | `PhoneResourceTest.aNewAddressReplacesTheOldOne` |
| PHN-002 | A person MUST have at most 10 phones; one more pushes out the one not seen longest | `PhoneResourceTest.theEleventhPhonePushesOutTheOneNotSeenLongest` |
| PHN-003 | A member MUST NOT learn anything about the phone of another person, nor change it by its id | `PhoneResourceTest.aForeignPhoneLooksLikeNoPhoneAndStaysAsItIs` |
| PHN-004 | An address MUST belong to one phone only, the one that registered it last, also when two do so at the same moment | `PhoneResourceTest.oneAddressAtTheSameMomentIsOneRowAndNoFault` |
| PHN-005 | The address of a phone MUST NOT be in the log, also not after a fault | `PhoneResourceTest.theAddressIsNeverInTheLogAlsoNotAfterAFault` |
| FUE-001 | The consumption of a full fill MUST be what was filled since the last full fill of the same fuel, for 100 km; without one, after a fill that was not noted, or without kilometres in between there MUST be none | `FillConsumptionBATest`, `FillConsumptionBAPropertiesTest`, `FillResourceTest.theConsumptionIsWhatWasFilledSinceTheLastFullTank` |
| FUE-002 | A later day MUST NOT have fewer kilometres than an earlier one, over all fuels of a car, also when fills are noted at the same moment | `FillResourceTest.aLaterDayNeverHasFewerKilometres`, `FillResourceTest.fillsAtTheSameMomentStillFitTogether` |
| FUE-003 | A member MUST NOT learn anything about the fills of another person, nor add, change or delete one | `FillResourceTest.aStrangerCannotListFills`, `FillResourceTest.aStrangerCannotNoteAFill`, `FillResourceTest.aStrangerCannotChangeAFill`, `FillResourceTest.aStrangerCannotDeleteAFill` |
| PAP-001 | Of the papers of one kind of a car only the one that ends last MUST be current, on the same day the one added last | `PaperCurrentBATest`, `PaperResourceTest.onlyTheInsuranceThatEndsLaterIsCurrentUntilItIsDeleted` |
| PAP-002 | A member MUST NOT learn anything about the papers of another person, nor add, change or delete one | `PaperResourceTest.aStrangerCannotListPapers`, `PaperResourceTest.aStrangerCannotAddAPaper`, `PaperResourceTest.aStrangerCannotChangeAPaper`, `PaperResourceTest.aStrangerCannotDeleteAPaper` |
| PAP-003 | The note of a paper MUST NOT be in the log, also not after a fault | `PaperResourceTest.theNoteIsNeverInTheLogAlsoNotAfterAFault` |
| PAP-004 | The kind of a paper MUST NOT change | `PaperResourceTest.theKindOfAPaperIsFixed` |
| PAP-005 | A failed inspection MUST end on the day it was done, so that it never replaces one that ends later | `PaperDaysBATest.aFailedInspectionEndsOnNoOtherDay`, `PaperResourceTest.aFailedInspectionEndsTheSameDayAndNeverReplacesAGoodOne` |
| PAP-006 | Insurer, number of the policy and station MUST NOT be in the log, also not after a fault | `PaperResourceTest.theTextsOfAKindAreNeverInTheLogAlsoNotAfterAFault` |
| PAP-007 | A paper MUST NOT have details of another kind, and a vignette for more than one day MUST NOT say at what time it starts | `PaperKindBATest`, `PaperResourceTest.whatBelongsToAnotherKindIsRefused`, `PaperResourceTest.onlyAVignetteForOneDaySaysWhenItStarts` |
| PAP-008 | A proposed vignette MUST end as its sort says, counted from its first day, and have the official price in force on that day, or none when it is not known | `VignetteProposalBATest`, `VignettePriceBATest`, `PaperProposalResourceTest.aVignetteHasItsDaysAndItsPrice` |
| PAP-009 | A proposed insurance MUST end after one year, with its 1, 2 or 4 parts at equal distances counted from the first day | `InsuranceProposalBATest`, `PaperProposalResourceTest.anInsuranceHasTheDaysOfItsParts` |
| PAP-010 | A proposed inspection that was passed MUST end after two years when it was done at most 3 calendar years after the year of the car, otherwise, and without a year, after one; a failed one the same day, the first one three years after the first registration | `InspectionProposalBATest`, `PaperProposalResourceTest.anInspectionLooksAtTheYearOfTheCar` |
| PAP-011 | A proposed tax MUST be due on 30 June and 31 October in two parts, and at once on 30 April with 5 % less, from 1 May in Bulgaria on 30 June without a discount | `TaxProposalBATest`, `PaperProposalResourceTest.theDiscountOfTheTaxEndsWithThe30thOfAprilInBulgaria` |
| PAP-012 | A proposal MUST NOT end before it begins, and each part MUST be due between both days | `ProposalPropertiesTest` |
| PAP-013 | A choice for a proposal that is missing or belongs to another kind MUST be refused by its name | `ProposalChoicesBATest`, `PaperProposalResourceTest.whatDoesNotFitIsRefusedByName` |
| PAP-014 | A member MUST NOT learn from a proposal whether the car of another person exists | `PaperProposalResourceTest.aStrangerCannotTellTheCarFromOneThatDoesNotExist` |
| PAP-015 | What ends next MUST be the current papers of all cars in use of the member and of nobody else, at most 100, the one that ends soonest first, and MUST name for each car the kinds without any paper | `PaperDeadlinesBATest`, `DeadlineResourceTest.thePapersOfBothCarsAreThereTheOneThatEndsSoonestFirst`, `DeadlineResourceTest.nobodySeesTheDeadlinesOfAnother`, `DeadlineResourceTest.anArchivedCarIsNotThereUntilItIsBroughtBack`, `DeadlineResourceTest.aPaperThatIsHistoryIsNotThereUntilItCountsAgain`, `DeadlineResourceTest.aCarWithoutAnInspectionIsNamedWithTheMissingKind` |
| PAP-016 | The days left of a paper MUST be counted from the day it is in Bulgaria: 0 on its last day, negative after it | `PaperDeadlinesBATest.theDaysLeftFollowTheCalendarInBulgaria`, `DeadlineResourceTest.theDayIsTheOneInBulgaria` |
| EXP-001 | The service history of a car MUST be all its expenses for maintenance, repair and tyres, and no other | `ExpenseResourceTest.theServiceHistoryIsOnlyMaintenanceRepairAndTyres` |
| EXP-002 | A member MUST NOT learn anything about the expenses of another person, nor add, change or delete one | `ExpenseResourceTest.aStrangerCannotListExpenses`, `ExpenseResourceTest.aStrangerCannotAddAnExpense`, `ExpenseResourceTest.aStrangerCannotChangeAnExpense`, `ExpenseResourceTest.aStrangerCannotDeleteAnExpense` |
| EXP-003 | Title, workshop and note of an expense MUST NOT be in the log, also not after a fault | `ExpenseResourceTest.whatTheOwnerWroteIsNeverInTheLogAlsoNotAfterAFault` |
| CST-001 | What a car cost in a time MUST be the prices of all its papers, fills and expenses from the first to the last day, both included, and the sum by kind and the sum by month MUST both be that total; a paper counts with its full price on the day it begins and is not spread over its months | `CostCalculationBATest`, `CostCalculationBAPropertiesTest`, `CostResourceTest.theFirstAndTheLastDayCountAndNoDayAround`, `CostResourceTest.aPaperCountsOnlyOnTheDayItBegins` |
| CST-002 | The kilometres of a time MUST be the largest less the smallest reading of the fills, expenses and inspections in it, an inspection on the day it was done and also a failed one, but none that is still to come (`NOT_YET_INSPECTED`), and the cost for 100 km the total for them, a half rounded up; with fewer than two different readings there MUST be neither | `CostCalculationBATest.aHalfIsRoundedUp`, `CostResourceTest.insuranceFuelAndARepairAreAddedUpForTheKilometres`, `CostResourceTest.withFewerThanTwoReadingsNobodyKnowsWhatAKilometreCosts`, `CostResourceTest.theKilometresOfAnInspectionCountWithThoseOfAFill`, `CostResourceTest.anInspectionCountsOnTheFirstAndTheLastDayAndOnNoDayAround`, `CostResourceTest.anInspectionWithoutKilometresOrWithTheSameChangesNothing`, `CostResourceTest.aFailedInspectionCountsBecauseItsReadingIsAsTrue`, `CostResourceTest.aCarNotYetInspectedGivesNoKilometresButItsPriceCounts` |
| CST-003 | A member MUST NOT learn anything about the costs of the car of another person | `CostResourceTest.aStrangerCannotAskWhatACarCosts` |
| MAK-001 | The key of a make or model MUST NOT be changed, removed or used for something else, also when its name is corrected | `MakeBFTest.everyKeyOfTheFirstListIsStillThere` |
| MAK-002 | Two makes, or two models of one make, MUST NOT have the same name or search name when capitals, marks on letters, spaces and hyphens do not count | `MakeBFTest.noTwoMakesAndNoTwoModelsOfAMakeAreCalledTheSame`, `NameComparisonBATest` |
| ALR-001 | Without the settings of Google the service MUST start and say that Google is not set up | `AlertSettingsResourceTest.withoutTheSettingsTheServiceRunsAndSaysThatGoogleIsNotSetUp` |
| ALR-002 | With only some of the settings of Google the service MUST NOT start | `FirebaseSettingsBATest.withOnlySomeValuesTheServiceDoesNotStart` |

## Personal data

| What | Why it is kept | Until when |
| --- | --- | --- |
| Name and number plate of a car | Its owner recognises it by them in the list. The plate may be left out | Until the owner of the server deletes the car; a better way is [question Q4](../../../docs/open-questions.md) |
| Make, model, year and fuel of a car | A workshop asks for them, and the fuel decides the unit of a fill. All may be left out | As long as the car |
| The fills of a car: day, kilometres, fuel, amount and what was paid. Never where | Its owner sees what the car uses and what it costs | Until the owner deletes the fill, or as long as the car |
| The papers of a car: kind, first and last day, and what it cost. The price may be left out | Its owner sees what ends and when and what the car costs, and later is reminded | Until the owner deletes the paper, or as long as the car |
| The note of a paper, which may be left out | Its owner writes down what the other fields have no place for, such as where it was bought. It can say anything, so it never gets into the log or an event | It goes with the paper |
| The insurer and the number of the policy of an insurance, which may be left out | Its owner needs both after an accident and to renew it. The number leads to the owner, so neither gets into the log or an event | They go with the paper |
| The result, kilometres and station of an inspection; kilometres and station may be left out | Its owner sees whether the car passed, how far it had driven then, and where to go again. The station tells where the owner was, so it never gets into the log or an event | They go with the paper |
| The sort of a vignette and the time it starts, and the year of a tax, which may be left out | Its owner sees for how long the vignette was bought and which year is paid | They go with the paper |
| The expenses of a car: kind, day, title, what was paid, and the kilometres, which may be left out | Its owner sees what was done to the car and when, and what it costs | Until the owner deletes the expense, or as long as the car |
| The workshop of an expense, which may be left out | Its owner finds who did the work when the car breaks again or is sold. It can be the name of a person, so it never gets into the log or an event | It goes with the expense |
| The note of an expense, which may be left out | Its owner writes down what the other fields have no place for, such as what to look at next time. It can say anything, so it never gets into the log or an event | It goes with the expense |
| When a car was archived | Its owner sees since when it is out of use | Until it is brought back, or as long as the car; the event `CarArchived` with its moment stays in the outbox until 7 days after it was sent, also when the car is brought back or deleted before |
| Whose car it is: the claim `sub` of the token, never a name or an address | Only this person may see it | As long as the car; the copies in the events about cars stay in the outbox until 7 days after they were sent, also when the car is deleted before |
| Address of a phone: the registration token that Google gave the app on it | To send it a message that wakes the phone up; none is sent yet. Never a name or a model: they are not needed | Until the app forgets the phone, the address is new, another phone registers it, or 10 other phones of the person were seen later |
| The id of a phone, which the app makes up, and whose phone it is: the claim `sub` | The app changes and forgets its phone by the id; only messages for this person may go there | As long as the address |
| When a phone was last seen | The one not seen longest goes when there are too many | As long as the address |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
