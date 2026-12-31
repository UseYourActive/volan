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
| AND-007 | Text MUST reach a contrast of 4.5:1 on its background, light and dark | `ThemeTest.textCanBeReadOnItsBackground` |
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

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
