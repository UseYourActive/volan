// What the pipeline does with the real cloud (cloud.yml).
// Usage: node tools/iac/cloud.mjs plan <environment>                  shows what would happen, as Markdown
//        node tools/iac/cloud.mjs apply <environment> <fingerprint>   does it, when it is still the same
//        node tools/iac/cloud.mjs tell <folder>                       writes the plans into the pull request, or without
//                                                                     one a ticket when code and cloud differ
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { apply, changes, fingerprint, make, summary } from './plan.mjs';
import { states } from './terraform.mjs';

/** The state the pipeline itself stands on. Only a person changes it. */
const BY_HAND = 'foundation';
export const TICKET = 'The cloud is not what the code says';
const NOTHING = 'nothing changes.';
const mine = (root, environment) => states(root).filter((s) => s.startsWith(`${environment}/`) && !s.endsWith(`/${BY_HAND}`));

/** What to write where. `known` are the comments of the pull request or the open tickets. */
export function message({ pull, texts, known, marker = '<!-- plan of terraform -->' }) {
  const body = `${marker}\n${texts.join('\n\n')}`.slice(0, 60_000);
  const same = known.find((k) => (pull ? k.body?.startsWith(marker) : k.title === TICKET));
  if (pull) return same ? { method: 'PATCH', path: `/issues/comments/${same.id}`, body: { body } } : { method: 'POST', path: `/issues/${pull}/comments`, body: { body } };
  if (same || texts.every((t) => t.split('\n\n').every((part) => part.endsWith(NOTHING)))) return null;
  return { method: 'POST', path: '/issues', body: {
    title: TICKET, labels: ['type:bug', 'P1', 'agent:ready', 'role:platform-engineer'],
    body: `## Problem\n\nThe weekly comparison found a difference. Somebody changed the cloud by hand, or a merge was not applied.\n\n${texts.join('\n\n')}\n\n## Acceptance criteria\n\n- [ ] It is known who or what made the difference\n- [ ] What should stay is in the code; what should not is gone after the next run of "Cloud"\n- [ ] A plan says "nothing changes"\n`,
  } };
}

async function api(method, path, body) {
  const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function main([command, where, expected]) {
  const root = process.cwd();
  if (command === 'plan') {
    const plans = [];
    for (const state of mine(root, where)) plans.push([state, (await make(root, state)).plan]);
    console.log(plans.map(([state, plan]) => summary(state, plan)).join('\n\n'));
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `fingerprint=${plans.map(([s, p]) => `${s}=${fingerprint(p)}`).join(',')}\nchanges=${plans.flatMap(([, p]) => changes(p)).length}\n`);
    }
  } else if (command === 'apply') {
    const marks = new Map((expected ?? '').split(',').filter(Boolean).map((m) => m.split('=')));
    for (const state of mine(root, where)) await apply(root, state, marks.get(state));
  } else if (command === 'tell') {
    const texts = readdirSync(where, { recursive: true }).filter((f) => f.endsWith('.md')).sort().map((f) => readFileSync(join(where, f), 'utf8').trim()).filter(Boolean);
    const pull = process.env.PR;
    if (!texts.length) return;
    const step = message({ pull, texts, known: await api('GET', pull ? `/issues/${pull}/comments?per_page=100` : '/issues?state=open&per_page=100') });
    if (step) await api(step.method, step.path, step.body);
  } else throw new Error('Use plan, apply or tell');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.argv.slice(2)); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
