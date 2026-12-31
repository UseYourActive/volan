# Frontend

Angular, newest version with long-term support, standalone components, strict TypeScript. The client is generated from the contracts.

| Rule | Why | Checked by |
| --- | --- | --- |
| Folders by feature: `features/<name>`, shared parts in `shared`, technical parts in `core` | A feature is found and removed in one place | lint |
| Loading, empty and failed are three states, each with its text | "Nothing there" must not hide a fault | component test |
| Pages speak the language of the user; server texts are never shown as they are | Codes are translated in one place | component test |
| Match things by key, never by label | Labels repeat | review |
| An answer is kept with its question and shown only while that is still the question | A slow answer must not replace the right one | component test |
| Colours, sizes and spaces come from the theme; how a page is built stands in `docs/design.md` | One look, and a dark mode | lint, designer role |
| No text stands in a page; every language has a file of the same type | A missing translation does not compile | lint, compiler |
| A token stays in memory, never in a storage of the browser | Every script can read those | lint, browser test |
| The browser is allowed only what the client needs, and any error it reports fails the test | A page can look right and be broken | browser test |
| One image for all environments; settings are read at the start | What was tested is what runs | lint |
| An error in a browser reaches the logs of the project, without personal data | Nobody else would tell | test of the whole project |
| Everything works with the keyboard and passes the accessibility check | For everybody | browser test |
| Scrolling, focus, history and layout are tested in a real browser | Simulated ones do not have them | browser test |
| Every page is tried with data of real size | Small samples hide slowness | browser test |
| A new page gets a mockup first and a look by the designer role after | Cheaper to change | review |
