---
date: 2026-12-30
---
# An error message printed the access token

A script gave Git its token as an argument. When Git failed, the message repeated the whole command. GitHub hides a token in logs, but not its Base64 form.
**Rule:** secrets reach a program through the environment or its input, never as an argument, and a test makes the command fail and looks for the secret.
