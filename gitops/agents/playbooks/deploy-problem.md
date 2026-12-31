# A deploy does not work

1. What does Argo CD say? The message of the application names the resource. Locally: `node tools/local/cluster.mjs status` in the devtools.
2. Does production suffer? Revert the pull request in this repository that brought the version. Look for the reason afterwards.
3. The usual reasons, most common first:
   - A setting is missing in `overlays/<environment>` of the service: the pod does not start, and its log names the setting.
   - The tables: the job `…-db-migration` failed, so the old version still runs. Read its log. Never change a script that has run; write the next one.
   - A secret has another name or field than the service reads.
   - The smoke test after the deploy failed: the service runs but refuses everybody. Usually issuer or keys of the sign-in.
4. Repair it where the mistake is, normally in the repository of the service. The next version comes here by itself.
5. A version that was reverted does not come back by itself, the next one does.

**Check:** `node tools/gitops/check.mjs && node tools/gitops/app.mjs list`
