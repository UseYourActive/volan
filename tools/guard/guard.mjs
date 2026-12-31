// Blocks pull requests that weaken the quality gates. Runs from main (workflow_run), so a PR cannot change the rules
// that judge it. Pure functions here; the GitHub part is in run.mjs.

// In the blueprint the same files stand in folders below, such as base/
const PROTECTED = [/(^|\/)\.github\/workflows\/gate-guard\.yml$/, /(^|\/)tools\/guard\//];
/** Every workflow is watched, because each may hold a job that ci-ok waits for. */
const WORKFLOW = /(?:^|\/)\.github\/workflows\/[^/]+\.ya?ml$/;
const TEST_FILE = /(^|\/)src\/(?:test|androidTest)\/.*$|\.(test|spec)\.(m?js|tsx?)$/;
/** Limits that may only rise: in a pom.xml `<name>90</name>` whose name ends in minimum or threshold. */
const THRESHOLD = /<([\w.-]*(?:minimum|threshold))>\s*([\d.]+)\s*</gi;
/** Which files run.mjs has to fetch. */
export const RELEVANT = /(^|\/)pom\.xml$|(^|\/)\.github\/workflows\/|(^|\/)tools\/guard\/|(^|\/)src\/(?:test|androidTest)\/.*\.(?:java|kt)$|\.(test|spec)\.(m?js|tsx?)$/;

const count = (text, re) => (text.match(re) ?? []).length;
const tests = (text) => count(text, /@(?:Test|ParameterizedTest|Property|RepeatedTest|ArchTest)\b|^\s*(?:it|test)(?:\.each\([^)]*\))?\(/gm);
const skips = (text) => count(text, /@(?:Disabled|Ignore)\b|\b(?:it|test|describe)\.(?:skip|only|todo|fixme)\b|\b(?:fit|fdescribe|xit|xdescribe)\(/g);

/** Job ids of a workflow (two-space indent under "jobs:"). */
export function jobs(yaml) {
  const body = yaml.split(/^jobs:\s*$/m)[1] ?? '';
  return [...body.matchAll(/^ {2}([\w-]+):\s*$/gm)].map((m) => m[1]);
}

/** The jobs that ci-ok waits for. */
export function needed(yaml) {
  const job = /^ {2}ci-ok:\s*\n((?: {4}.*\n?|\s*\n)*)/m.exec(yaml)?.[1] ?? '';
  return (/^ {4}needs:\s*\[([^\]]*)\]/m.exec(job)?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

const LOOSE = /continue-on-error:\s*(?:true|\$)|\|\|\s*(?:true|:)|if:\s*(?:\$\{\{\s*)?false/g;

/**
 * @param {{path: string, oldPath?: string, before: string|null, after: string|null}[]} changes
 * @returns {string[]} problems; empty when the gates are intact
 */
export function guard(changes) {
  const problems = [];
  let testsBefore = 0;
  let testsAfter = 0;
  for (const { path, oldPath, before, after } of changes) {
    const b = (before ?? '').replaceAll('\r\n', '\n');
    const a = (after ?? '').replaceAll('\r\n', '\n');
    if (PROTECTED.some((re) => re.test(path) || re.test(oldPath ?? ''))) problems.push(`${path}: the gate guard itself can only be changed by the owner`);
    if (TEST_FILE.test(path) || TEST_FILE.test(oldPath ?? '')) {
      testsBefore += tests(b);
      testsAfter += tests(a);
      if (skips(a) > skips(b)) problems.push(`${path}: adds skipped or focused tests`);
    }
    if (path.endsWith('pom.xml')) {
      const now = Object.fromEntries([...a.matchAll(THRESHOLD)].map((m) => [m[1], Number(m[2])]));
      for (const [, name, value] of b.matchAll(THRESHOLD)) {
        if (!(now[name] >= Number(value))) problems.push(`${path}: ${name} drops from ${value} to ${now[name] ?? 'nothing'}`);
      }
      const skipped = /<skip(?:Tests|ITs)?>\s*true/g;
      if (count(a, skipped) > count(b, skipped)) problems.push(`${path}: skips tests or checks`);
    }
    const was = oldPath ?? path;
    if (WORKFLOW.test(was) && before !== null) {
      const same = after !== null && path === was;
      const left = new Set(same ? jobs(a) : []);
      for (const job of jobs(b)) if (!left.has(job)) problems.push(`${was}: job "${job}" is removed`);
      if (same) {
        const waits = new Set(needed(a));
        for (const job of needed(b)) if (!waits.has(job)) problems.push(`${was}: ci-ok no longer waits for "${job}"`);
        if (count(a, LOOSE) > count(b, LOOSE)) problems.push(`${was}: a step may now fail without failing the build`);
      }
    }
  }
  if (testsAfter < testsBefore) problems.push(`The number of tests drops from ${testsBefore} to ${testsAfter} in the changed files`);
  return problems;
}
