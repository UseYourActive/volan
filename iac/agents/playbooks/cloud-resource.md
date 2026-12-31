# Add or change something in the cloud

1. Is there a module for it in `modules/`? Use it. A new module only for something that at least two places need, or that has rules worth testing.
2. Change `environments/local` first and apply it to the AWS on your computer; it is free and thrown away.
3. Then `test` and `prod`, with the same modules. Values that differ stand in the environment, never as an `if` in a module.
4. Read the plan in the pull request line by line. `destroy` or `replace` on something that holds data needs a ticket of its own that says what happens to the data.
5. Rights: only the actions the service really calls, and only on its own resources. No `*`.
6. Does it cost money? The owner says yes first, in the ticket.
7. The setting the service needs is in all of its overlays before the image that reads it.

**Check:** `node tools/iac/check.mjs && node tools/iac/terraform.mjs validate && node tools/iac/terraform.mjs test`
