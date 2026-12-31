// The first state of an account cannot live in a bucket that does not exist yet. This makes the bucket with a state on this
// computer and then moves the state into it. Usage: node tools/iac/first-time.mjs <environment>
// Sign in to AWS before it, and look twice: it uses the account you are signed in to.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { join } from 'node:path';
import { states, terraform } from './terraform.mjs';

const environment = process.argv[2];
const folder = `environments/${environment}/foundation`;
if (environment === 'local' || !states(process.cwd()).includes(`${environment}/foundation`)) throw new Error('Name an environment that has a foundation: test or prod');
const main = join(folder, 'main.tf');
const code = readFileSync(main, 'utf8');
const run = async (...args) => {
  const { code: result } = await terraform(process.cwd(), folder, args);
  if (result) throw new Error(`terraform ${args[0]} did not work; nothing after it was done`);
};
try {
  writeFileSync(main, code.replace(/ {2}backend "s3" \{[\s\S]*?\n {2}\}\n/, ''));
  await run('init', '-input=false', '-reconfigure');
  await run('plan', '-input=false');
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await ask.question(`\nMake this in the account you are signed in to, as "${environment}"? Write yes: `);
  ask.close();
  if (answer !== 'yes') process.exitCode = 1;
  else {
    await run('apply', '-input=false', '-auto-approve');
    writeFileSync(main, code);
    await run('init', '-input=false', '-migrate-state', '-force-copy');
    for (const file of ['terraform.tfstate', 'terraform.tfstate.backup']) rmSync(join(folder, file), { force: true });
    console.log('Done. The state is in the bucket now.');
  }
} finally {
  writeFileSync(main, code);
}
