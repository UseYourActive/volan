# Add or change an alarm or a dashboard

1. An alarm is for something that users notice or will notice soon, and that somebody can do something about. Anything else is a panel on a dashboard.
2. Find the fields with a search in OpenObserve on the local cluster. Guessed names give an alarm that never rings.
3. Alarms stand in `monitoring/base/show/alarms.json`. The SQL gives one row per service that is in trouble, with `service_name` and `n`. `step` is what a tired person should do first.
4. Dashboards stand in `dashboards.json` next to it.
5. Bring it into the local cluster and **make it ring**: break the thing, wait, and look at what arrived. An alarm nobody has seen ringing does not count.
6. It rings too often? Change what it measures. Do not only raise the number until it is quiet.

**Check:** `node --test "monitoring/base/show/*.test.mjs"`, and in the devtools `node tools/local/cluster.mjs up` and `test`
