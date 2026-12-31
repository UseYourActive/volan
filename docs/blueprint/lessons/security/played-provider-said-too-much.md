---
date: 2026-12-31
---
# The played Google hid that addresses would get into the log

The played sign-in sent a short name (`preferred_username`) that Google does not send. Without it Keycloak takes the mail address as the name and writes it into its log at every refused sign-in. With the played provider the log looked clean.
**Rule:** what plays an outside system sends exactly what the real one sends, and leaves out what it leaves out. A check that looks for personal data reads the log of the real program after a refusal, not only after a success.
