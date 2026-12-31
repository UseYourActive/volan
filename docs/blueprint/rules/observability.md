# Logs, metrics, traces, alarms

Services send everything with OpenTelemetry. OpenObserve stores and shows it; because the data is standard, another tool can take its place.

| Rule | Why | Checked by |
| --- | --- | --- |
| Logs go to standard output as JSON, one line per event | The platform collects them | service template |
| ERROR: somebody must look. WARN: went wrong, handles itself. INFO: a step of the business. DEBUG: details | An error log people read | review |
| One request number runs through all services, also through queues | One search shows the whole way | system test |
| Numbers and states are fields, not part of the sentence | They can be searched and counted | review |
| No ids of people or orders as labels of a metric | Every value makes a new series | review |
| Every outside call has a time and a result metric | You see which partner is slow | service template |
| "Alive" looks only at the process, "ready" may look at the database | An outage must not restart everything | service template |
| Health and metrics calls do not count as traffic | They hide the error rate | review |
| Alarm on what users feel: errors, slowness, silence, events that wait | Causes are found after that | review |
| Every alarm names its first step, and was seen ringing once | Otherwise nobody trusts it | review |
| Certificates have an alarm 30 days before they end | The most boring outage is the most common | review |
| Dashboards and alarms are files in `gitops` | They can be reviewed and restored | the cluster removes other alarms |
| An alarm becomes a ticket by itself | A message somebody has to read at night is read too late | `test` of the local cluster |
