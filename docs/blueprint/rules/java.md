# Java

Java: the newest long-term version that all needed libraries support, proven by a build. Quarkus: the newest long-term version.

| Rule | Why | Checked by |
| --- | --- | --- |
| Constructor injection and `final` fields | A test creates the class without a framework | architecture test |
| Data is a `record` | Short, and nobody changes it on the way | review |
| A `record` with an array has its own `equals` and `hashCode`, and a `toString` that names the size | The ones Java writes compare the address of the array, not its content | architecture test for the first two, review |
| No Lombok and no generated mappers; mapping is a class with plain methods | What runs can be read and debugged | build |
| One method level says what happens, the next how | The use case reads like a list | review |
| A refusal is a `BusinessException` with a code that never changes; one place turns it into an answer | Clients act on the code, and no Resource decides about statuses | test |
| Three kinds of fault: business, access, technical | They differ in answer, repetition and alarm | review |
| `switch` over an enum has no `default` | A new value breaks the build, not production | compiler |
| Settings are typed interfaces with a prefix of their own, checked at the start | A missing setting stops the deploy, not a customer | start of the service |
| A new setting has no default in the code when a wrong value does harm | Silence hides the mistake | review |
| Per kind of behaviour one class behind an interface, not a second `switch` | A new kind adds a class and changes nothing | review |
| A resource repeats `@Path` even when its interface has it | Otherwise annotations on the class are ignored | architecture test |
| Call standards in the code (`slf4j`, OpenTelemetry, OpenFeature), choose the library in the build | A library can be replaced | review |
| Comments say why. A requirement or ticket number is welcome | What the code does is already there | review |

A layer that scoped beans cannot inject through the constructor may use field injection; the exception names its reason in the code and in the architecture test.
