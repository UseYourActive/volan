# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| AND-001 | The app MUST start and show its name | `MainActivityTest.theAppStartsAndShowsItsName` |
| AND-002 | The data of the app MUST NOT be copied from the phone by a backup or a move to another phone | `ReleaseManifestTest.theDataIsNotCopiedFromThePhone` |
| AND-003 | The release MUST NOT allow calls without encryption | `ReleaseManifestTest.httpIsNotAllowed` |
| AND-004 | The release MUST NOT ask for a permission that has no written reason | `ReleaseManifestTest.onlyPermissionsWithAReasonAreAsked` |
| AND-005 | The app MUST start and show its name also after shrinking, on a phone without the services of Google | `StartTest.theShrunkAppStartsAndShowsItsName` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
