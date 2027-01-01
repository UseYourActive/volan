# Tables

- `common/`: runs in every environment
- `local/`: sample data for the computer of a developer
- `callbacks/`: no tables, but what Flyway runs on each of its connections: a script gives up after waiting 5 seconds for a table, and no statement runs longer than 5 minutes
- `flyway.conf`: the settings of Flyway for every environment

The rules are in [database](../../../docs/blueprint/rules/database.md). The build makes the jOOQ classes from `common/`, so a query with a wrong column does not compile. In an environment the scripts run as a job before the new version starts, with a user that may change tables; the service itself may not.
