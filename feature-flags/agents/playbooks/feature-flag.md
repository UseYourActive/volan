# A feature flag: add, switch, remove

**Add**

1. Add it to `flags/<service>.json`, with `on` empty or `["local"]`. Purpose: one sentence that says what it switches and when somebody would do it.
2. A temporary flag gets `until`: the day by which everybody has the feature.
3. In the service: one method in the class of flags of that feature, with the safe answer for the case that nobody can tell. Test it switched on **and** off: a misspelled name looks like "off".
4. Merge the service first or at the same time. A flag nobody asks for does nothing.

**Switch:** change `on`, one environment per pull request.

**Remove**

1. In the service: delete the method, keep the way that won. Release it everywhere, also to production.
2. Then delete the flag here.

**Check:** `node tools/flags/build.mjs && node --test "tools/flags/*.test.mjs"`
