# What is the same everywhere

| Topic | How | Where it is written down |
| --- | --- | --- |
| Errors | One form with a stable code and the number of the request; the client turns the code into words. One exception: Quarkus refuses an ambiguous path (such as `/a/..;/b`) with 400 and an empty body, before our form applies | `docs/blueprint/rules/api.md` |
| Sign-in | A token from the sign-in; the gateway and every service check it | `docs/blueprint/rules/security.md` |
| Request number | From the gateway through every call, event and log line | `commons` |
| Contracts | First the contract, then the code; a change that breaks others becomes a new version next to the old one | `api-management` of each service |
| Events | Saved together with the data, numbered afterwards, accepted twice | The decisions of the services; how others will read them: [decision 0007](../decisions/0007-readers-fetch-events-over-http.md), the reading is not built yet |
| Logs, traces, measurements | OpenTelemetry to one address in the cluster | `gitops` |
| Switches | OpenFeature; a missing answer means the safe value | `feature-flags` |
| Test data | One idea of a car | `test-data-generator` |
