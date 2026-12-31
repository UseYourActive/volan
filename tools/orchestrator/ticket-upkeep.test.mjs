import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as epics from './epics.mjs';
import { EPICS_IN, REPOSITORIES } from './settings.mjs';

process.env.GITHUB_REPOSITORY = 'o/devtools';
/** The files every repository gets from the blueprint: here in base/, in a project beside these. */
const shared = (path) => (existsSync('docs/blueprint') ? path : `../../base/${path}`);
const NOW = Date.parse('2026-12-26T12:00:00Z');
const HOUR = 3_600_000;
const issue = (number, extra = {}) => ({ key: number, repo: EPICS_IN, number, id: number * 10, title: `t${number}`, state: 'open', labels: [], body: '', trusted: true, ...extra });
const numbers = (list) => list.map((i) => i.number);
const LINKS = { main: 'o/docs', devtools: 'o/tools' };
const epicOf = (extra) => epics.epicTitleOf(issue(1000, extra));

test('label and title decide before the kind of the repository', () => {
  // In a project of one repository only the label and the title can tell
  const devtools = REPOSITORIES.find((r) => r.kind === 'devtools')?.name;
  assert.equal(epicOf({ labels: ['security'], repo: devtools }), 'Epic: code quality and security');
  assert.equal(epicOf({ title: '[deps] jsdom' }), 'Epic: dependency updates');
  if (devtools) assert.equal(epicOf({ repo: devtools }), 'Epic: agents and their tools');
  assert.equal(epicOf({ labels: ['slow-job'] }), 'Epic: agents and their tools');
  assert.equal(epicOf({}), null);
});

test('tickets without an epic are linked once; the choice of the ticket writer stays', () => {
  const updates = issue(200, { title: 'Epic: dependency updates', labels: ['epic'], state: 'closed' });
  const own = issue(201, { title: 'Epic: messages', labels: ['epic'] });
  const issues = [updates, own, issue(1, { labels: ['type:dependency'] }), issue(2, { labels: ['type:dependency'] }), issue(3), issue(4, { labels: ['idea'] })];
  const found = epics.plan({ now: NOW, issues, children: new Map([[200, []], [201, [2]]]) });
  assert.deepEqual(found.link.map((l) => ({ ...l, issue: l.issue.number })), [{ epic: 200, issue: 1, id: 10, reopen: true }]);
  assert.deepEqual(numbers(found.orphans), [3]);
  assert.equal(found.create.length, epics.EPICS.length - 1);
});

test('an epic closes a day after its last ticket, a standing one never, an empty one never', () => {
  const closed = (number, hours) => issue(number, { state: 'closed', closedAt: NOW - hours * HOUR });
  const epic = (number, body = '') => issue(number, { title: `Epic: ${number}`, labels: ['epic'], body });
  const issues = [epic(100), epic(101), epic(102, epics.STANDING), epic(103), epic(104), closed(1, 30), closed(2, 2), closed(3, 30), issue(4)];
  const children = new Map([[100, [1]], [101, [2]], [102, [3]], [103, []], [104, [4]]]);
  assert.deepEqual(epics.plan({ now: NOW, issues, children }).close, [100]);
});

test('every epic gives the whole picture, and the files it links exist', () => {
  for (const e of epics.EPICS) {
    const body = epics.epicBody(e, LINKS);
    assert.deepEqual(epics.gaps(body), [], e.title);
    assert.ok(body.includes(epics.STANDING), e.title);
    for (const [, repo, path] of body.matchAll(/o\/(docs|tools)\/blob\/main\/([^)#]+)/g)) {
      assert.ok(existsSync(shared(path)) || (repo === 'tools' && existsSync(path)), `${e.title}: ${path}`);
    }
    assert.doesNotMatch(body, /\{main\}|\{devtools\}/);
  }
});

test('an epic with only a goal is incomplete', () => {
  assert.equal(epics.gaps('## Goal\nx').length, epics.SECTIONS.length - 1);
  const short = epics.SECTIONS.map((s) => `## ${s}\nshort`).join('\n\n');
  assert.deepEqual(epics.gaps(short), ['The whole picture: 1 words, at least 50']);
  assert.equal(epics.gaps(null).length, epics.SECTIONS.length);
});

test('the template and the form ask for the same sections', () => {
  const template = readFileSync(shared('docs/blueprint/templates/epic.md'), 'utf8');
  assert.deepEqual([...template.matchAll(/^## (.+?)\r?$/gm)].map((m) => m[1]), epics.SECTIONS);
  const form = readFileSync(shared('.github/ISSUE_TEMPLATE/epic.yml'), 'utf8');
  assert.deepEqual([...form.matchAll(/^ {6}label: "(.+)"\r?$/gm)].map((m) => m[1]), epics.SECTIONS);
});

test('a ticket an agent left without labels is found after an hour; those of people are left alone', () => {
  const byAgent = (number, hours, extra = {}) => issue(number, { byAgent: true, createdAt: NOW - hours * HOUR, ...extra });
  const issues = [byAgent(1, 2), byAgent(2, 0.5), byAgent(3, 2, { labels: ['agent:ready'] }), byAgent(4, 2, { state: 'closed' }), byAgent(5, 2, { byAgent: false })];
  assert.deepEqual(epics.plan({ now: NOW, issues, children: new Map() }).unlabelled.map((i) => i.number), [1]);
  assert.match(readFileSync('.github/workflows/ticket-upkeep.yml', 'utf8'), /epics\.mjs\r?\n\s+env:\r?\n\s+GH_TOKEN: .+\r?\n\s+AGENT_BOT: /);
});

test('a ticket that fits nowhere gets a home after ten minutes, a finished one too', () => {
  const rest = issue(300, { title: epics.REST, labels: ['epic'] });
  const found = epics.plan({ now: NOW, issues: [rest, issue(1, { createdAt: NOW - HOUR }), issue(2, { createdAt: NOW - 60_000 }), issue(3, { state: 'closed', createdAt: 1 })], children: new Map([[300, []]]) });
  assert.deepEqual(found.link.map((l) => [l.epic, l.issue.number]), [[300, 1], [300, 3]]);
  assert.deepEqual(numbers(found.orphans), [2]);
});

test('an epic knows for which tickets its text was written', () => {
  const text = epics.epicBody(epics.EPICS[0], LINKS);
  const tickets = [{ number: 1, state: 'open' }, { number: 2, state: 'closed' }];
  const body = epics.stored(text, tickets, true);
  assert.deepEqual(epics.outdated(body, tickets), []);
  assert.ok(body.includes(epics.STANDING));
  assert.equal(epics.stored(body, tickets, true), body, 'storing twice changes nothing');
  assert.match(epics.outdated(body, [{ number: 1, state: 'closed' }, tickets[1], { number: 3, state: 'open' }]).join(), /#1x #3$/);
  assert.match(epics.outdated(body, [tickets[0]]).join(), /left: #2x/);
  assert.equal(epics.outdated(text, tickets).length, 1, 'never stored: every ticket is new');
});

test('finished ideas have an epic, an open idea waits for the ticket writer', () => {
  const rest = issue(300, { title: epics.REST, labels: ['epic'] });
  const found = epics.plan({ now: NOW, issues: [rest, issue(1, { state: 'closed', labels: ['idea:proposed'] }), issue(4, { labels: ['idea'] })], children: new Map([[300, []]]) });
  assert.deepEqual(found.link.map((l) => l.issue.number), [1]);
  assert.deepEqual(found.orphans, []);
});

const AGENTS = 'Epic: agents and their tools';
const PART_2 = `${AGENTS}, part 2`;
const epicIssue = (number, title, extra = {}) => issue(number, { title, labels: ['epic'], ...extra });
/** A state with every epic of EPICS, a standing #159 for the agents, finished tickets under `filled` ([epic, how many]) and more issues. */
const upkeepState = (filled, more = [], hours = 48) => {
  const others = epics.EPICS.filter((e) => e.title !== AGENTS).map((e, i) => epicIssue(900 + i, e.title, { body: epics.STANDING }));
  const issues = [epicIssue(159, AGENTS, { body: epics.STANDING }), ...others, ...more];
  const children = new Map(issues.filter(epics.isEpic).map((e) => [e.number, []]));
  let next = 10_000;
  for (const [number, size] of filled) {
    for (let i = 0; i < size; i++) {
      issues.push(issue(++next, { state: 'closed', closedAt: NOW - hours * HOUR }));
      children.get(number).push(next);
    }
  }
  return { now: NOW, issues, children };
};
const repair = (number, extra = {}) => issue(number, { title: `Fix the workflow "CI" on main (${number})`, createdAt: NOW - HOUR, ...extra });
const titles = (found) => found.create.map((e) => e.title);
const links = (found) => found.link.map((l) => [l.epic, l.issue.number]);

test('a title tells its part; no ending is part 1', () => {
  assert.deepEqual(epics.partOf(AGENTS), { title: AGENTS, part: 1 });
  assert.deepEqual(epics.partOf(`${AGENTS}, part 12`), { title: AGENTS, part: 12 });
  assert.deepEqual(epics.partOf('Epic: x, part 1'), { title: 'Epic: x, part 1', part: 1 });
  assert.equal(epics.partOf(`Epic: x, part ${epics.LAST_PART}`).part, epics.LAST_PART);
  assert.equal(epics.partOf(`Epic: x, part ${epics.LAST_PART + 1}`).part, 1);
});

test('an epic gets its next part at 95 sub-issues, once, and links of the same run count', () => {
  assert.deepEqual([epics.NEXT_PART_AT, epics.LIMIT], [95, 100]);
  assert.deepEqual(titles(epics.plan(upkeepState([[159, 94]]))), []);
  assert.deepEqual(titles(epics.plan(upkeepState([[159, 95]]))), [PART_2]);
  assert.deepEqual(titles(epics.plan(upkeepState([[159, 94]], [repair(1)]))), [PART_2]);
  assert.deepEqual(titles(epics.plan(upkeepState([[159, 95]], [epicIssue(870, PART_2)]))), []);
});

test('a finished epic gets a next part only when a ticket needs it', () => {
  const updates = (size, more = []) => {
    const state = upkeepState([], more);
    const epic = state.issues.find((i) => i.title === 'Epic: dependency updates');
    epic.state = 'closed';
    state.children.set(epic.number, Array.from({ length: size }, (_, i) => 20_000 + i));
    return titles(epics.plan(state));
  };
  assert.deepEqual(updates(100), []);
  assert.deepEqual(updates(100, [issue(1, { labels: ['type:dependency'] })]), ['Epic: dependency updates, part 2']);
});

test('a ticket goes to the first part with a free place', () => {
  const found = epics.plan(upkeepState([[159, 99]], [epicIssue(870, PART_2), repair(1), repair(2)]));
  assert.deepEqual(links(found), [[159, 1], [870, 2]]);
  assert.deepEqual(titles(found), []);
});

test('when every part is full the next one is created; the ticket waits for it and goes nowhere else', () => {
  const found = epics.plan(upkeepState([[159, 100], [870, 100]], [epicIssue(870, PART_2), repair(1)]));
  assert.deepEqual(titles(found), [`${AGENTS}, part 3`]);
  assert.equal(found.create[0].continues, 870);
  assert.deepEqual([found.link, found.orphans], [[], []]);
});

test('the text of a later part names the part before it, is complete and stays standing', () => {
  for (const rule of epics.EPICS) {
    const first = epics.epicBody(rule, LINKS);
    const state = { now: NOW, issues: [epicIssue(159, rule.title, { body: first })], children: new Map([[159, Array.from({ length: 95 }, (_, i) => i + 1000)]]) };
    const part = epics.plan(state).create.find((e) => e.title === `${rule.title}, part 2`);
    const body = epics.epicBody(part, LINKS);
    assert.match(body, /This epic continues #159\b/, rule.title);
    assert.deepEqual(epics.gaps(body), [], rule.title);
    assert.equal(body.includes(epics.STANDING), first.includes(epics.STANDING), rule.title);
  }
});

test('a full standing epic closes a day after its last ticket, once a later part exists', () => {
  const part2 = epicIssue(870, PART_2, { body: epics.STANDING });
  assert.deepEqual(epics.plan(upkeepState([[159, 100]], [part2], 25)).close, [159]);
  assert.deepEqual(epics.plan(upkeepState([[159, 100]], [part2], 23)).close, []);
  assert.deepEqual(epics.plan(upkeepState([[159, 99]], [part2], 25)).close, [], 'it still has a free place');
  assert.deepEqual(epics.plan(upkeepState([[159, 100]], [], 25)).close, []);
  assert.deepEqual(epics.plan(upkeepState([[870, 100]], [part2], 25)).close, [], 'the last part stays open');
});

/** A stand-in for GitHub: `answers` maps a path to an error status or an answer; without one a change succeeds. */
const github = (answers = {}) => {
  const calls = [];
  const lines = [];
  const call = async (path, { method = 'GET', body, allow = [] } = {}) => {
    calls.push([method, path, body]);
    const answer = answers[path];
    if (typeof answer === 'number') {
      if (allow.includes(answer)) return null;
      throw Object.assign(new Error(`${method} ${path}: ${answer} {"message":"Parent cannot have more\\nthan 100 sub-issues"}`), { status: answer });
    }
    if (method === 'POST' && path === '/{repo}/issues') return { number: 870 + calls.filter(([, p]) => p === path).length - 1, id: 8700 };
    return answer ?? {};
  };
  const run = (state, extra = {}) => epics.carryOut(state, { call, pause: 0, renew: async () => calls.push(['renew']), log: (l) => lines.push(l), ...extra });
  return { calls, lines, run, linked: () => calls.filter(([, p]) => p?.endsWith('/sub_issues')).map(([, p, b]) => [Number(p.split('/')[3]), b.sub_issue_id]) };
};

test('a ticket without a place is linked in the same run, after the next part was created', async () => {
  const fake = github();
  assert.equal(await fake.run(upkeepState([[159, 100]], [repair(1)])), 0);
  assert.deepEqual(fake.calls[0].slice(0, 2), ['POST', '/{repo}/issues']);
  assert.deepEqual([fake.calls[0][2].title, fake.calls[0][2].labels], [PART_2, ['epic']]);
  assert.match(fake.calls[0][2].body, /continues #159\b/);
  assert.deepEqual(fake.linked(), [[870, 10]]);
  // More tickets than one part can hold: the new part gets a next one at once
  const many = github();
  await many.run(upkeepState([[159, 100]], Array.from({ length: 101 }, (_, i) => repair(2000 + i))));
  assert.deepEqual(many.calls.filter(([, p]) => p === '/{repo}/issues').map(([, , b]) => b.title), [PART_2, `${AGENTS}, part 3`]);
  assert.deepEqual([870, 871].map((n) => many.linked().filter(([e]) => e === n).length), [100, 1]);
});

/** Two repairs for #159, a ticket for the finished #800, a ticket without labels, and #801, whose tickets are done. */
const mixed = () => {
  const state = upkeepState([[801, 1]], [epicIssue(801, 'Epic: done'), repair(1), repair(2), issue(3, { labels: ['type:dependency'], createdAt: NOW }),
    issue(4, { byAgent: true, createdAt: NOW - 2 * HOUR })]);
  state.issues.find((i) => i.title === 'Epic: dependency updates').state = 'closed';
  return state;
};
const UPDATES = 900 + epics.EPICS.filter((e) => e.title !== AGENTS).findIndex((e) => e.title === 'Epic: dependency updates');
const did = (fake, method, path) => fake.calls.some(([m, p]) => m === method && p === path);

test('a refused link is reported and everything after it still happens; the exit code is 1', async () => {
  for (const [status, parent] of [[422, 404], [404, 404]]) {
    const fake = github({ '/{repo}/issues/159/sub_issues': status, '/{repo}/issues/1/parent': parent, '/{repo}/issues/2/parent': parent });
    assert.equal(await fake.run(mixed()), 1);
    assert.deepEqual(fake.linked().map(([, id]) => id), [10, 20, 30, 40]);
    assert.ok(did(fake, 'PATCH', `/{repo}/issues/${UPDATES}`), 'the link after it opens its epic again');
    assert.ok(did(fake, 'POST', '/{repo}/issues/4/labels'));
    assert.deepEqual(fake.calls.find(([, p]) => p === '/{repo}/issues/801')[2], { state: 'closed', state_reason: 'completed' });
    assert.deepEqual(fake.calls.at(-1), ['renew']);
    assert.deepEqual(fake.lines.filter((l) => l.startsWith('::warning::')),
      [1, 2].map((n) => `::warning::#${n} was not linked to epic #159: ${status} Parent cannot have more than 100 sub-issues`));
  }
});

test('a refused link of a ticket that has a parent by now is no failure', async () => {
  const fake = github({ '/{repo}/issues/159/sub_issues': 422, '/{repo}/issues/1/parent': { number: 157 }, '/{repo}/issues/2/parent': { number: 157 } });
  assert.equal(await fake.run(mixed()), 0);
  assert.deepEqual(fake.lines.filter((l) => l.startsWith('::warning::')), []);
  assert.ok(fake.lines.includes('#1 already belongs to epic #157'));
  assert.deepEqual(fake.calls.at(-1), ['renew']);
});

test('a refused link opens no closed epic; a limit or a fault of GitHub ends the step', async () => {
  const path = `/{repo}/issues/${UPDATES}/sub_issues`;
  for (const parent of [404, { number: 5 }]) {
    const fake = github({ [path]: 422, '/{repo}/issues/3/parent': parent });
    await fake.run(mixed());
    assert.ok(!did(fake, 'PATCH', `/{repo}/issues/${UPDATES}`));
  }
  for (const status of [403, 429, 500, 503]) {
    const fake = github({ [path]: status });
    await assert.rejects(fake.run(mixed()), { status });
    assert.ok(!fake.calls.some(([m]) => m === 'renew'));
  }
});

test('a dry run changes nothing and prints the planned parts and links', async () => {
  const fake = github();
  assert.equal(await fake.run(upkeepState([[159, 99]], [repair(1), repair(2)]), { dryRun: true }), 0);
  assert.deepEqual(fake.calls, []);
  assert.deepEqual(fake.lines, [`Create: ${PART_2}`, '#1 belongs to epic #159', `#2 belongs to epic "${PART_2}"`]);
});

test('a nearly full epic without a rule brings a warning, no new epic, until it has a next part', async () => {
  const own = (size, more = []) => upkeepState([[310, size]], [epicIssue(310, 'Epic: see how it runs', { body: epics.STANDING }), ...more]);
  const fake = github();
  assert.equal(await fake.run(own(95)), 0);
  assert.deepEqual(fake.calls, [['renew']]);
  assert.match(fake.lines.join('\n'), /^::warning::Epic #310 has 95 of the 100 sub-issues/);
  assert.deepEqual(epics.plan(own(94)).full, []);
  assert.deepEqual(epics.plan(own(95, [epicIssue(311, 'Epic: see how it runs, part 2')])).full, []);
});

test('the part 2 of a stranger gets no ticket, does not replace the real one and closes nothing', async () => {
  const strange = epicIssue(860, PART_2, { trusted: false, body: epics.STANDING });
  assert.deepEqual(titles(epics.plan(upkeepState([[159, 95]], [strange]))), [PART_2]);
  assert.deepEqual(epics.plan(upkeepState([[159, 100]], [strange], 48)).close, []);
  const fake = github();
  await fake.run(upkeepState([[159, 100]], [strange, repair(1)]));
  assert.deepEqual(fake.linked(), [[870, 10]], 'the part of the same run counts as trusted');
  for (const issues of [[strange, epicIssue(870, PART_2)], [epicIssue(870, PART_2), strange]]) {
    assert.deepEqual(links(epics.plan(upkeepState([[159, 100]], [...issues, repair(1)]))), [[870, 1]]);
  }
  // An epic without a rule: the stranger's next part does not silence the warning, and the stranger's own epic brings none
  const own = epicIssue(310, 'Epic: see how it runs');
  assert.deepEqual(epics.plan(upkeepState([[310, 95]], [own, epicIssue(311, `${own.title}, part 2`, { trusted: false })])).full, [310]);
  assert.deepEqual(epics.plan(upkeepState([[310, 95]], [{ ...own, trusted: false }])).full, []);
});

test('a huge part number creates no endless parts, not even one of a trusted author', async () => {
  for (const [number, trusted] of [['1000000000000000000000', false], ['1000000000000000000000', true], [epics.LAST_PART, true]]) {
    const fake = github();
    const created = () => fake.calls.filter(([, p]) => p === '/{repo}/issues').map(([, , b]) => b.title);
    const log = (line) => {
      fake.lines.push(line);
      assert.ok(created().length < 5, 'the loop does not end');
    };
    const state = upkeepState([[159, 100], [860, 100]], [epicIssue(860, `${AGENTS}, part ${number}`, { trusted }), repair(1)]);
    await fake.run(state, { log });
    const last = number === epics.LAST_PART;
    assert.deepEqual(created(), last ? [] : [PART_2]);
    assert.deepEqual(fake.linked(), last ? [] : [[870, 10]]);
    assert.equal(fake.lines.includes('Without an epic: #1'), last);
  }
});

test('the script itself: api() gives the error its status, the exit code is 1, and a dry run only reads', () => {
  const name = EPICS_IN;
  const list = [
    ...epics.EPICS.map((e, i) => ({ number: 900 + i, title: e.title, labels: [{ name: 'epic' }], ...(i % 2 ? { author_association: 'OWNER' } : { user: { login: 'agents[bot]' } }) })),
    { number: 800, title: 'Epic: dependency updates', labels: [{ name: 'epic' }] },
    { number: 1, title: 'Fix the workflow "CI" on main', labels: [] }, { number: 2, title: '[deps] x', labels: [] },
  ].map((i) => ({ id: i.number * 10, state: 'open', body: '', created_at: '2026-12-26T10:00:00Z', closed_at: null, author_association: 'NONE', user: { login: 'x' }, ...i }));
  const agents = 900 + epics.EPICS.findIndex((e) => e.title === AGENTS);
  const stub = `globalThis.fetch = async (url, { method, body }) => {
    const [, , , repo, ...rest] = new URL(url).pathname.split('/');
    const path = '/' + rest.join('/');
    if (method !== 'GET') console.log('SENT ' + method + ' ' + path);
    const answer = (status, data) => new Response(JSON.stringify(data), { status });
    if (method === 'POST' && path === '/issues/${agents}/sub_issues') return answer(422, { message: 'Parent cannot have more than 100 sub-issues' });
    if (path.endsWith('/parent')) return answer(404, {});
    if (path === '/issues' && method === 'GET') return answer(200, url.includes('labels=') || repo !== '${name}' ? [] : ${JSON.stringify(list)});
    return answer(200, path.endsWith('/sub_issues') ? [] : {});
  };`;
  const script = (...args) => spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, 'tools/orchestrator/epics.mjs', ...args],
    { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'o/devtools', GH_TOKEN: 'none', AGENT_BOT: 'agents[bot]' } });
  const real = script();
  assert.equal(real.status, 1, real.stderr);
  assert.match(real.stdout, new RegExp(`::warning::#1 was not linked to epic #${agents}: 422 Parent cannot have more than 100 sub-issues`));
  assert.match(real.stdout, /SENT POST \/issues\/901\/sub_issues[\s\S]*Every epic fits its tickets/);
  assert.doesNotMatch(real.stdout, /Create:|issues\/800/, 'the epics of the bot and the owner count, the copy of a stranger does not');
  const dry = script('--dry-run');
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /#1 belongs to epic/);
  assert.doesNotMatch(dry.stdout, /SENT/);
});
