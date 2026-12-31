// Says in a few lines what a plan of Terraform would do, and first what it would delete. Applies a plan only when it is
// still the one that was shown. Usage: node tools/iac/plan.mjs <environment>/<module>
// The full plan is not kept as a file on GitHub, because everybody can load files of a public repository.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { terraform } from './terraform.mjs';

const WORDS = { 'delete,create': 'replaces', 'create,delete': 'replaces', delete: 'deletes', create: 'creates', update: 'changes' };
const ORDER = ['deletes', 'replaces', 'changes', 'creates'];

/** @param {object} plan the output of terraform show -json */
export function changes(plan) {
  return (plan.resource_changes ?? []).map((r) => ({ what: WORDS[r.change.actions.join()], address: r.address, forced: (r.change.replace_paths ?? []).map((p) => p.join('.')) }))
    .filter((c) => c.what).sort((a, b) => ORDER.indexOf(a.what) - ORDER.indexOf(b.what) || a.address.localeCompare(b.address));
}

/** The same number means: the same things would happen, to the last value. */
export const fingerprint = (plan) => createHash('sha256').update(JSON.stringify((plan.resource_changes ?? []).filter((r) => r.change.actions.join() !== 'no-op' && r.change.actions.join() !== 'read')
  .map((r) => [r.address, r.change.actions, r.change.after ?? null]).sort((a, b) => a[0].localeCompare(b[0])))).digest('hex').slice(0, 12);

export function summary(state, plan) {
  const all = changes(plan);
  if (!all.length) return `**${state}**: nothing changes.`;
  const count = ORDER.map((what) => [what, all.filter((c) => c.what === what).length]).filter(([, n]) => n).map(([what, n]) => `${what} ${n}`).join(', ');
  const gone = all.filter((c) => ['deletes', 'replaces'].includes(c.what));
  const warning = gone.length ? `\n> [!CAUTION]\n> ${gone.length} ${gone.length === 1 ? 'thing is' : 'things are'} deleted, with everything in ${gone.length === 1 ? 'it' : 'them'}.\n` : '';
  const lines = all.slice(0, 60).map((c) => `- ${['deletes', 'replaces'].includes(c.what) ? `**${c.what}**` : c.what} \`${c.address}\`${c.forced.length ? ` because of ${c.forced.join(', ')}` : ''}`);
  return `**${state}**: ${count}.\n${warning}\n${lines.join('\n')}${all.length > 60 ? `\n- and ${all.length - 60} more` : ''}`;
}

/** Makes a plan and reads it. The words of Terraform go to standard error, so that the summary can be used alone. */
export async function make(root, state, { variables = [], network, then = '' } = {}) {
  const mark = '--- plan as JSON ---';
  const script = `terraform init -input=false -no-color > /tmp/init 2>&1 || { cat /tmp/init; exit 1; }
    terraform plan -input=false -no-color -lock-timeout=5m -out=/tmp/plan "$@" > /tmp/words 2>&1 || { cat /tmp/words; exit 1; }
    cat /tmp/words; echo; echo '${mark}'; terraform show -json /tmp/plan; echo; ${then}`;
  const { code, output } = await terraform(root, `environments/${state}`, variables.flatMap((v) => ['-var', v]), { network, quiet: true, script });
  const at = output.indexOf(mark);
  if (at < 0) throw new Error(`the plan of ${state} did not work:\n${output.slice(-3000)}`);
  const [json, ...rest] = output.slice(at + mark.length).trimStart().split('\n');
  return { code, words: output.slice(0, at), plan: JSON.parse(json), rest: rest.join('\n') };
}

/** @param {string} [expected] the fingerprint of the plan somebody approved; without it nobody had to */
export async function apply(root, state, expected, options = {}) {
  const { plan } = await make(root, state, options);
  if (expected && fingerprint(plan) !== expected) {
    throw new Error(`The cloud or the code has changed since the plan was shown. Start the run again and look at the new plan:\n${summary(state, plan)}`);
  }
  console.log(summary(state, plan));
  if (!changes(plan).length) return;
  // Terraform itself refuses when somebody changes something in between: the plan names the state it was made for.
  const { code, rest } = await make(root, state, { ...options, then: 'exec terraform apply -input=false -no-color /tmp/plan' });
  console.log(rest);
  if (code) throw new Error(`${state} was not applied completely`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(summary(process.argv[2], (await make(process.cwd(), process.argv[2])).plan)); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
