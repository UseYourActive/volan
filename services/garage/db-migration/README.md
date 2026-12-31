# Tables

- `common/`: runs in every environment
- `local/`: sample data for the computer of a developer

The rules are in [database](../../../docs/blueprint/rules/database.md). The build makes the jOOQ classes from `common/`, so a query with a wrong column does not compile. In an environment the scripts run as a job before the new version starts, with a user that may change tables; the service itself may not.
