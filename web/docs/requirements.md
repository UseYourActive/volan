# Requirements

One sentence, one number, one thing. MUST has no exception; SHOULD needs a written reason to break it. A number is never used again, also after its rule is gone. The build checks that every named test exists.

| Id | Rule | Test |
| --- | --- | --- |
| WEB-001 | A customer MUST be able to place, see and cancel an order with a phone and with a desktop | `journey` |
| WEB-002 | Everything MUST work with the keyboard and pass the automatic accessibility check, light and dark | `orders` |
| WEB-003 | A failure MUST NOT look like an empty list | `orders-page` |
| WEB-004 | A text of a server MUST NOT reach the page as it is | `orders` |
| WEB-005 | A second try after a lost answer MUST NOT make a second order | `new-order-page` |
| WEB-006 | A token MUST NOT be kept where another script can read it later | `frame` |
| WEB-007 | Every text MUST exist in every language, and a choice MUST be remembered | `language` |
| WEB-008 | An error in a browser MUST reach the logs of the project without personal data | `error-reports` |
| WEB-009 | A page with 1,000 orders SHOULD answer a click within a second on a slow computer | `speed` |
| WEB-010 | Somebody whose account is not invited MUST read so in their language and be able to choose another account | `sign-in` |
| WEB-011 | A member MUST be able to add a car and find it in their list, with a phone and with a desktop | `cars` |
| WEB-012 | A second try after a lost answer MUST NOT add a second car | `new-car-page` |
| WEB-013 | A member MUST be able to open and change their car, and a refused change MUST keep everything typed | `cars` |
| WEB-014 | A car MUST be archived only after a clear yes, and MUST be found among the archived cars and brought back from there | `cars` |

Before you add one, ask: can I imagine the test? If not, the sentence is not finished.
