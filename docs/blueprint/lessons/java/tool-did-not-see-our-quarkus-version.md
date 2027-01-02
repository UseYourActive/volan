---
date: 2027-01-01
---
# A tool did not see our Quarkus version and said nothing

The agent server of Quarkus asks Maven for the property `quarkus.platform.version`; ours was called `quarkus.version`. It wrote that only into its own log (`~/.quarkus/agent-mcp/agent-mcp.log`), listed no rules for our extensions, and searched the documents of its default version. That was the same as ours by chance, so the first proof looked right.
**Rule:** versions in the parent `pom.xml` have the names that the generator of the framework gives them. When you try a tool that should know our version, read in its log which version it found.
**Check:** `tools/orchestrator/settings.test.mjs` holds the name, in a project whose parts are all in one repository.
