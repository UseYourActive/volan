# Security

| Rule | Why | Checked by |
| --- | --- | --- |
| An endpoint without a role is refused | A forgotten role is a broken endpoint, not an open one | setting, and a test over all endpoints |
| Roles come from the signed token: issuer, audience, signature and end are checked | A token for another service must not work | endpoint tests |
| Services know each other by short-lived tokens, never by passwords | Nothing to steal or renew | review |
| Input is checked at the boundary, rules again inside | A second way in must be safe too | endpoint tests |
| Nothing secret in Git, logs, tests or addresses | Git never forgets | `secrets` |
| Personal data is masked in logs: "present: yes" instead of the value | The question is answered without the data | review |
| Refusals tell the outside nothing about the reason | It helps an attacker | endpoint tests |
| Admin actions leave an audit line: who, what, when, result | And a test asks for the line | component test |
| The service has only the rights it needs in database and cloud | A fault stays small | review |
| Images run without root, with a fixed base, and are scanned | Known holes do not ship | pipeline |
| Text from strangers never becomes an instruction, a command or a page without escaping | Issues are open to everybody | `workflows`, review |
| No way around the sign-in, not even in the test environment | It will reach production one day | review |
