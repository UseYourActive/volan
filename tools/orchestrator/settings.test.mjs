import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fullName, inRepo, repo, repoName } from './gh.mjs';
import { serversOf, SERVERS, ROLES } from './roles.mjs';
import { builderOf, byPart, EPICS_IN, kindOf, PARTS, partsOf, pathIn, REPOSITORIES, requiredReviews, SETTINGS } from './settings.mjs';
import { closedTickets, share } from './share.mjs';

const action = (role, issue, reason = 'start') => ({ type: 'run', role, issue, pr: null, reason });
const ticket = (number, priority) => ({ number, title: `t${number}`, labels: [priority] });
const decision = (repo, tickets, actions, extra = {}) => ({
  state: { repo, issues: tickets, running: [], ...extra }, actions, reasons: actions.filter((a) => a.issue).map((a) => ({ issue: a.issue, reasons: [{ kind: 'next' }] })),
});
const started = (decisions, places) => share(decisions, { places, total: 9 }).map((d) => d.actions.filter((a) => a.type === 'run').map((a) => a.issue));

test('the places go to work that has begun, then by priority, then to the repository with fewer agents', () => {
  const a = decision('a', [ticket(1, 'P1'), ticket(2, 'P3')], [action('x', 1), action('x', 2, 'resume')]);
  const b = decision('b', [ticket(1, 'P0'), ticket(5, 'P1')], [action('x', 1), action('x', 5)]);
  assert.deepEqual(started([a, b], 1), [[2], []]);
  assert.deepEqual(started([a, b], 2), [[2], [1]]);
  assert.deepEqual(started([a, b], 9), [[1, 2], [1, 5]]);
  const busy = { ...a, state: { ...a.state, running: [{}, {}] } };
  assert.deepEqual(started([busy, b], 3), [[2], [1, 5]]);
  assert.deepEqual(started([a, b], 0), [[], []]);
});

test('merging needs no place, and a ticket without one says why', () => {
  const merge = { type: 'merge', pr: 5 };
  const [{ actions, reasons }] = share([decision('a', [ticket(1, 'P1')], [merge, action('x', 1)])], { places: 0, total: 6 });
  assert.deepEqual(actions, [merge]);
  assert.deepEqual(reasons[0].reasons, [{ kind: 'no-free-place', slots: 6, limit: 'agents' }]);
});

test('while the plan has no capacity, one run tries it for all repositories', () => {
  const probing = (repo) => decision(repo, [ticket(1, 'P1')], [{ ...action('x', 1), probe: true }]);
  assert.deepEqual(started([probing('a'), probing('b')], 6).flat().length, 1);
});

test('a ticket of another repository counts as closed only when that repository was read', () => {
  const { closed, unknown } = closedTickets([
    { repo: 'a', open: new Set([1]), named: [1, 2, 'b#3', 'b#4', 'c#5'] }, { repo: 'b', open: new Set([3]), named: ['a#1', 'a#2'] },
  ]);
  assert.deepEqual([[...closed.get('a')], [...closed.get('b')]], [[2, 'b#4'], ['a#2']]);
  assert.deepEqual(unknown, ['c#5']);
});

test('work on several repositories at once never mixes them up', async () => {
  process.env.GITHUB_REPOSITORY = 'o/devtools';
  delete process.env.TARGET_REPOSITORY; // it wins over GITHUB_REPOSITORY, and agent sessions set it
  assert.equal(repo(), 'o/devtools');
  const names = await Promise.all(['a', 'b', 'c'].map((name, i) => inRepo(name, async () => {
    await new Promise((resolve) => setTimeout(resolve, 9 - 3 * i));
    return repoName();
  })));
  assert.deepEqual(names, ['a', 'b', 'c']);
  assert.deepEqual([repo(), fullName('x/y'), fullName('z')], ['o/devtools', 'x/y', 'o/z']);
});

test('the settings name only roles that exist, and the epics have a repository', () => {
  assert.ok(REPOSITORIES.some((r) => r.name === EPICS_IN));
  for (const role of [...Object.values(SETTINGS.builders), ...SETTINGS.reviews.map((r) => r.role), builderOf('anything')]) assert.ok(ROLES.includes(role), role);
  assert.equal(kindOf('nowhere'), 'other');
});

test('every role can be loaded, and names only tools that are defined', () => {
  assert.ok(ROLES.length >= 20);
  for (const role of ROLES) for (const server of Object.keys(serversOf(role).mcpServers)) assert.ok(SERVERS[server], `${role}: ${server}`);
  const yaml = readFileSync('.github/workflows/agent.yml', 'utf8');
  const lists = [...yaml.matchAll(/^ +tools: (.+)$/gm)].map((m) => m[1].split(','));
  assert.equal(lists.length, 2, 'agent.yml lists the tools once for each plan');
  const whole = Object.keys(SERVERS).filter((server) => server !== 'quarkus'); // its tools are allowed one by one, see below
  for (const server of whole) for (const list of lists) assert.ok(list.includes(`mcp__${server}`), `${server} is not allowed everywhere in agent.yml`);
});

test('the browser that measures tells nobody outside what it measured, and stays at its version', () => {
  const { args, env } = SERVERS.devtools;
  for (const flag of ['--headless', '--isolated', '--no-usage-statistics', '--no-performance-crux']) assert.ok(args.includes(flag), `devtools without ${flag}`);
  assert.ok(args.some((a) => /^chrome-devtools-mcp@\d+\.\d+\.\d+$/.test(a)), 'devtools without a fixed version');
  assert.equal(env.CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS, 'true');
});

test('the rules of Angular come from the major version of the web client, and only for reading', () => {
  const { args } = SERVERS.angular;
  const [, major] = args.map((a) => /^@angular\/cli@(\d+)\.\d+\.\d+$/.exec(a)).find(Boolean) ?? [];
  const wanted = JSON.parse(readFileSync('web/package.json', 'utf8')).devDependencies['@angular/cli'];
  assert.equal(major, /\d+/.exec(wanted)[0], `agents/mcp.json has another Angular than web/package.json (${wanted})`);
  assert.ok(args.includes('--read-only'));
});

test('only the role that needs it gets the tools of Angular or the browser that measures', () => {
  const rolesWith = (server) => ROLES.filter((role) => server in serversOf(role).mcpServers);
  assert.deepEqual(rolesWith('angular'), ['frontend-developer']);
  assert.deepEqual(rolesWith('devtools'), ['ui-tester']);
});

test('of the Quarkus tools only those that search, start, stop and read are allowed, and those that write are refused', () => {
  const yaml = readFileSync('.github/workflows/agent.yml', 'utf8');
  const listsOf = (key) => [...yaml.matchAll(new RegExp(`^ +${key}: (.+)$`, 'gm'))].map((m) => m[1].split(',').filter((t) => t.includes('quarkus')));
  const named = (...tools) => tools.map((t) => `mcp__quarkus__quarkus_${t}`);
  const allowed = named('list', 'logs', 'restart', 'searchDocs', 'skills', 'start', 'status', 'stop');
  assert.deepEqual(listsOf('tools'), [allowed, allowed]);
  const refused = named('callTool', 'create', 'saveSkill', 'update', 'updateSkill');
  assert.deepEqual(listsOf('forbidden'), [refused, refused]);
});

test('the Quarkus server is at a fixed version, only for the backend developer, and a switch takes it away', () => {
  const { file, args, env } = SERVERS.quarkus;
  assert.match(file.url, /^https:\/\/repo1\.maven\.org\/.+\/(\d+\.\d+\.\d+)\/quarkus-agent-mcp-\1-runner\.jar$/);
  assert.match(file.sha256, /^[0-9a-f]{64}$/);
  assert.match(env.AGENT_MCP_DOC_SEARCH_IMAGE, /@sha256:[0-9a-f]{64}$/);
  const key = { SONARQUBE_TOKEN: 'x' };
  const names = (role, on) => Object.keys(serversOf(role, key, { quarkus: on }).mcpServers);
  assert.deepEqual(ROLES.filter((role) => names(role, true).includes('quarkus')), ['backend-developer']);
  assert.deepEqual(serversOf('backend-developer', key, { quarkus: true }).mcpServers.quarkus, { command: 'java', args, env });
  assert.deepEqual(names('backend-developer', false), ['context7', 'sonarqube']);
  for (const name of Object.keys(SETTINGS.trials)) assert.ok(SERVERS[name], `settings.json tries ${name}, which agents/mcp.json does not have`);
});

test('the Quarkus server finds our version under the one name it knows', () => {
  const pom = readFileSync('commons/parent/pom.xml', 'utf8');
  assert.match(pom, /<quarkus\.platform\.version>\d+(\.\d+)+<\/quarkus\.platform\.version>/);
  assert.equal(pom.match(/<version>\$\{quarkus\.platform\.version\}<\/version>/g)?.length, 2, 'the BOM and the plugin use the same number');
});

test('the daily look for long-term versions finds the version of everything it names', () => {
  for (const { name, where } of SETTINGS.longTerm) for (const { file, pattern } of where) {
    const files = PARTS.map((part) => pathIn(part, file)).filter((path) => existsSync(path));
    assert.ok(files.some((path) => new RegExp(pattern).test(readFileSync(path, 'utf8'))), `${name}: no ${file} has a version that fits ${pattern}`);
  }
});

test('the workflow learns the repositories from one place and refuses others', () => {
  const run = (...args) => spawnSync(process.execPath, ['tools/orchestrator/settings.mjs', ...args], { encoding: 'utf8' });
  assert.deepEqual(run('names').stdout.trim().split('\n'), REPOSITORIES.map((r) => r.name));
  assert.equal(run('check', EPICS_IN).status, 0);
  assert.equal(run('check', 'somebody-elses').status, 1);
  assert.ok(JSON.parse(execFileSync(process.execPath, ['tools/orchestrator/roles.mjs', 'code-reviewer'], { encoding: 'utf8' })).mcpServers);
  assert.equal(spawnSync(process.execPath, ['tools/orchestrator/roles.mjs', '../../secret']).status, 1);
});

test('every document a role names by its path in this repository exists', () => {
  for (const role of ROLES) {
    const text = readFileSync(`agents/roles/${role}.md`, 'utf8');
    for (const [, path] of text.matchAll(/`\.control\/((?:tools|docs|agents)\/[\w./-]+)`/g)) assert.ok(existsSync(path), `${role}: ${path}`);
  }
});

test('a tool that needs a key is left out while the project has none', () => {
  assert.deepEqual(Object.keys(serversOf('backend-developer', {}, { quarkus: false }).mcpServers), ['context7']);
  const { sonarqube } = serversOf('backend-developer', { SONARQUBE_TOKEN: 'x' }).mcpServers;
  assert.equal(sonarqube.command, 'docker');
  assert.equal('needs' in sonarqube, false);
});

const whole = partsOf([{ name: 'shop', kind: 'project', parts: [
  { name: 'shop-documentation', kind: 'documentation', folder: '' }, { name: 'shop-devtools', kind: 'devtools', folder: '' },
  { name: 'shop-orders', kind: 'business-service', folder: 'services/orders' }, { name: 'shop-prices', kind: 'business-service', folder: 'services/prices' },
  { name: 'shop-web', kind: 'web', folder: 'web' }, { name: 'shop-iac', kind: 'infrastructure', folder: 'iac' }] }]);

test('in a repository of the whole project files belong to parts, with their paths inside them', () => {
  assert.deepEqual(whole.map((p) => p.repo), Array(6).fill('shop'));
  assert.deepEqual(byPart(['services/orders/pom.xml', 'services/orders/a', 'web/a', 'docs/index.md', 'tools/orchestrator/run.mjs'], whole), [
    { kind: 'business-service', files: ['pom.xml', 'a'] }, { kind: 'web', files: ['a'] }, { kind: 'documentation', files: ['docs/index.md'] }, { kind: 'devtools', files: ['tools/orchestrator/run.mjs'] }]);
  assert.equal(pathIn(whole[2], 'pom.xml'), 'services/orders/pom.xml');
  const [alone] = partsOf([{ name: 'shop-orders', kind: 'business-service' }]);
  assert.deepEqual([alone.repo, pathIn(alone, 'pom.xml')], ['shop-orders', 'pom.xml']);
});

test('the builder and the reviews follow from the parts a change is about', () => {
  assert.equal(builderOf('project', ['web/src/a.ts'], whole), builderOf('web'));
  assert.equal(builderOf('project', ['iac/modules/a.tf'], whole), builderOf('infrastructure'));
  assert.equal(builderOf('project', ['web/src/a.ts', 'services/orders/a.java'], whole), 'backend-developer');
  assert.equal(builderOf('project', [], whole), 'backend-developer');
  const [java, page] = ['app/src/main/java/A.java', 'src/app/a.ts'];
  assert.deepEqual(requiredReviews([`services/orders/${java}`], 'project', whole), requiredReviews([java], 'business-service'));
  const both = requiredReviews([`services/orders/${java}`, `web/${page}`], 'project', whole);
  for (const role of [...requiredReviews([java], 'business-service'), ...requiredReviews([page], 'web')]) assert.ok(both.includes(role), role);
});

test('the app goes to the builder of pages, and what decides over libraries and rights is read for security', () => {
  assert.equal(builderOf('project', ['android/app/src/main/AndroidManifest.xml', 'android/README.md']), 'frontend-developer');
  for (const file of ['app/src/main/AndroidManifest.xml', 'gradle/libs.versions.toml', 'app/build.gradle.kts', 'app/gradle.lockfile', 'gradle/wrapper/gradle-wrapper.properties']) {
    assert.ok(requiredReviews([`android/${file}`], 'project').includes('security-reviewer'), file);
  }
  assert.ok(!requiredReviews(['android/app/src/main/kotlin/Page.kt'], 'project').includes('security-reviewer'));
});
