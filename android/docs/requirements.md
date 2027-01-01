# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| AND-001 | The app MUST start and show its name | `MainActivityTest.theAppStartsAndShowsItsName` |
| AND-002 | The data of the app MUST NOT be copied from the phone by a backup or a move to another phone | `ReleaseManifestTest.theDataIsNotCopiedFromThePhone` |
| AND-003 | The release MUST NOT allow calls without encryption | `ReleaseManifestTest.httpIsNotAllowed` |
| AND-004 | The release MUST NOT ask for a permission that has no written reason | `ReleaseManifestTest.onlyPermissionsWithAReasonAreAsked` |
| AND-005 | The app MUST start and show its name also after shrinking, on a phone without the services of Google | `StartTest.theShrunkAppStartsAndShowsItsName` |
| AND-006 | Every colour of the app MUST be the one of the same name in the web client, light and dark | `ThemeTest.everyRoleHasTheColourOfTheWebClient` |
| AND-007 | Text MUST reach a contrast of 4.5:1 on its background, and the one large number of a page 3:1, light and dark | `ThemeTest.textCanBeReadOnItsBackground` |
| AND-008 | The settings of Android MUST offer English and Bulgarian for the app | `LanguagesTest.theSettingsOfAndroidOfferEnglishAndBulgarian` |
| AND-009 | A page MUST NOT contain a text, a colour or a size of its own | `SourcesTest.aPageTakesItsTextsColoursAndSizesFromOnePlace` |
| AND-010 | A page MUST NOT show a text that a server wrote | `CallsTest.aTextOfTheServerIsNeverTakenForACodeOrANumber` |
| AND-011 | Every code that a contract names MUST have a sentence in English and Bulgarian | `SentencesTest.everyCodeOfTheContractHasItsSentenceInBothLanguages` |
| AND-012 | A call MUST end after 15 seconds, with a problem that can be tried again | `CallsTest.anAnswerHasFifteenSeconds` |
| AND-013 | A second try of the same entry MUST send the same `Idempotency-Key`, and a new entry another one | `CallsTest.aSecondTryAfterALostAnswerSendsTheSameKeyAndANewEntryAnother` |
| AND-014 | A field or a word of a list that the contract does not know MUST NOT stop the app | `CallsTest.whatTheContractDoesNotKnowDoesNotStopTheApp` |
| AND-015 | The log of the phone MUST NOT hold the token, the address or the body of a call | `ShrunkCallsTest.theLogOfThePhoneSaysNothingAboutARefusedCall` |
| AND-016 | The app MUST read an answer also after shrinking | `ShrunkCallsTest.theShrunkAppReadsAnAnswer` |
| AND-017 | The refresh token MUST be stored only encrypted, with a key of the Android Keystore | `SignInTest.theStoredFileDoesNotHoldTheRefreshToken`, for the key `BrowserTest.aPersonSignsInThroughTheBrowserAndSignsOut` |
| AND-018 | The access token and the ID token MUST NOT stand in a file of the app | `SignInTest.theStoredFileDoesNotHoldTheRefreshToken` |
| AND-019 | A person MUST stay signed in after a restart of the app, without the browser | `SignInTest.aNewStartKeepsThePersonSignedInWithoutTheBrowser` |
| AND-020 | Calls at the same moment MUST refresh the token once | `SignInTest.tenCallsAtOnceRefreshOnce` |
| AND-021 | Only a refused refresh (`invalid_grant`) MUST end the sign-in; a missing connection or a fault of the server MUST NOT | `SignInTest.aRefusedRefreshSignsOutAndRemovesTheData`, `SignInTest.noConnectionKeepsTheSignInAndTryingAgainHelps`, `SignInTest.aFaultOfTheServerKeepsTheSignIn` |
| AND-022 | An answer of the browser that was not asked for, or has a foreign `state`, MUST change nothing | `SignInTest.onlyTheAnswerThatIsWaitedForIsLetThrough`, `SignInAnswerActivityTest.aForeignAnswerEndsThere` |
| AND-023 | After signing out no file of the app MUST hold data of the person, also when a call is made meanwhile | `SignInTest.signingOutEndsTheSessionAndLeavesNothingOfThePerson`, `SignInTest.aCallDuringSigningOutStoresNothingAgain` |
| AND-024 | The release MUST refuse the address of a server with `http` | `ServersTest.theReleaseRefusesAnAddressWithHttpAndTheTestBuildTakesIt` |
| AND-025 | Every control of the way into Volan MUST have a name for a screen reader and be at least 48 dp high | `SignInPagesTest.everyControlHasANameAndIsHighEnough` |
| AND-026 | A person MUST be able to sign in and out through a browser of the phone, also after shrinking | `BrowserTest.aPersonSignsInThroughTheBrowserAndSignsOut` |
| AND-027 | A start without a connection MUST show the cars and papers that were read last, and when that was | `GarageTest.withoutAConnectionTheNextStartShowsWhatWasReadLastAndWhen`, `GaragePagesTest.withOldDataThePageSaysHowOldItIsAndWhy` |
| AND-028 | A failure MUST NOT look like an empty list: "no car" appears only after the service said so | `GarageTest.withoutKeptDataAFailureIsNotAnEmptyList`, `GaragePagesTest.withNothingKeptAFailureDoesNotLookLikeAnEmptyList` |
| AND-029 | Days left MUST be counted from today in `Europe/Sofia`, also with old data | `DaysTest.aNewDayBeginsAtMidnightInBulgaria`, `DaysTest.theChangeToSummerTimeAndBackMakesNoDayMoreOrLess`, `GarageTest.aPaperWithTwoDaysLeftHasEndedYesterdayThreeDaysLater` |
| AND-030 | A car that is gone at the service MUST be gone from the phone after the next reading | `GarageTest.aCarThatIsGoneDisappearsFromThePhoneAfterTheNextReading` |
| AND-031 | After signing out or a change of the server the phone MUST NOT hold a car or paper of the person, also when an answer comes late | `GarageTest.afterSigningOutNothingIsLeftAndALateAnswerIsNotKept`, `SignInTest.aSecondPersonFindsNothingOfTheFirst` |
| AND-032 | An answer for a car that is no longer open MUST NOT replace the shown one | `GarageTest.aLateAnswerForTheCarBeforeDoesNotReplaceTheShownOne` |
| AND-033 | A list of 200 cars MUST draw only the visible ones and read 20 at a time on scrolling | `GaragePagesTest.of200CarsOnlyTheVisibleOnesAreDrawnAndTheRestIsReadOnScrolling` |
| AND-034 | A database of another form MUST NOT stop the app: it is thrown away and read again | `GarageTest.aFileOfAnotherFormIsThrownAwayAndReadAgain` |
| AND-035 | Every control of the pages with the cars MUST have a name for a screen reader and be at least 48 dp high | `GaragePagesTest.everyControlHasANameAndIsHighEnough` |
| AND-036 | Signing out MUST give the refresh token back to the sign-in, and MUST NOT say that the person is signed out everywhere when that failed | `SignInTest.signingOutGivesTheNewestRefreshTokenBackBeforeTheBrowserOpens`, `SignInTest.signingOutDuringARefreshGivesBackTheTokenOfItsAnswer`, `SignInTest.signingOutWithARefusedRevocationIsOnlyHere`, `SignInTest.signingOutWithoutAnAnswerInTimeIsOnlyHere` |
| AND-037 | A part that is not paid MUST be shown as a payment that is due or overdue, also beside the end of the same paper | `GarageTest.aPaperWithAPartThatIsNotPaidIsKeptTwice`, `GaragePagesTest.aPartThatIsNotPaidSaysThatAPaymentIsDueBesideTheEndOfTheSamePaper`, `GaragePagesTest.aMissedPartBelowAnotherIsOverdue` |
| AND-038 | The costs of a car MUST be shown as the service says them; the app MUST NOT add them up | `CostsTest.eachChoiceAsksForItsDaysAndShowsTheAmountsOfTheService`, `CostsPageTest.theAmountsAreThoseOfTheServiceAlsoWhenTheyDoNotAddUp` |
| AND-039 | Without `kilometres` the page with the costs MUST say that two readings are needed, and MUST NOT show a cost for 100 kilometres | `CostsPageTest.withoutKilometresThePageSaysThatTwoReadingsAreNeeded` |
| AND-040 | A month without costs MUST have its place among the bars | `CostsPageTest.aMonthWithoutCostsHasItsPlaceAmongTheBars` |
| AND-041 | A screen reader MUST read every month with its amount | `CostsPageTest.aScreenReaderHearsEveryMonthWithItsAmountTheNewestFirst` |
| AND-042 | An answer for a time that is no longer chosen MUST NOT replace the shown one | `CostsTest.aLateAnswerForTheTimeBeforeDoesNotReplaceTheShownOne` |
| AND-043 | Without a connection each of the four times MUST be shown as it was read last, with when that was; a failure MUST NOT look as if nothing was paid | `CostsTest.withoutAConnectionEachOfTheFourTimesIsShownAsItWasReadLast`, `CostsPageTest.withOldDataThePageSaysHowOldItIsAndWhy`, `CostsPageTest.loadingFailedAndNothingPaidAreThreeStates` |
| AND-044 | When the service answers 404 or 403 for the costs of a car, the page MUST say that the car does not exist, and the car and its costs MUST leave the phone | `CostsTest.aCarThatIsNotTheirsLeavesThePhoneWithAllItsCosts`, `CostsPageTest.aCarOfSomebodyElseSaysThatItDoesNotExistAndBackLeadsToTheFirstPage` |
| AND-045 | Every control of the page with the costs MUST have a name for a screen reader and be at least 48 dp high | `CostsPageTest.everyControlHasANameAndIsHighEnough` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
