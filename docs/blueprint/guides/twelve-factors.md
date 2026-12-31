# Ready for the cloud

The [twelve factors](https://12factor.net), and where to look for each in a Java service. Judge by file and line, or by trying it: what is configured is not always what runs.

| Factor | Look for |
| --- | --- |
| 1. Code | One service in its own folder or repository; no copy of another one; no branch per environment |
| 2. Dependencies | Fixed versions; no program of the computer called from the code |
| 3. Settings | From outside; no password as a default; every one is in the example file |
| 4. Outside systems | Reached only by a setting. Another provider means another setting |
| 5. Build and run | One image for all environments. **One** tool changes the tables: `hibernate-orm.database.generation=update` next to Flyway means that Flyway does not decide. Look into its history table: a wrong folder is skipped without a word |
| 6. No state | Lists and maps that grow, files next to the program, queues only in memory. Fine only for what may be lost |
| 7. Port | From a setting |
| 8. More copies | `@Scheduled` runs in **every** copy; limits and "already seen" counted in memory hold for one copy only |
| 9. Stopping | Ready in seconds. At the end, running work is finished or goes back into the queue. The cluster waits longer than that |
| 10. Same everywhere | The same database in tests, never another one |
| 11. Logs | Standard output only |
| 12. One-off work | Runs from the same image as its own job, never by hand on a server |

Say what goes wrong, with how many copies or at which moment. Without a harm there is no finding, and something a decision explains is not one either.
