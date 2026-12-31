// Shared by the scripts that turn findings into tickets: the same work in every repository of the project, and opening
// what was planned. With --dry-run nothing is written.
import { createIssue } from './fields.mjs';
import { inRepo } from './gh.mjs';
import { REPOSITORIES } from './settings.mjs';

export const dryRun = process.argv.includes('--dry-run') || process.env.DRY_RUN === 'true';

/** Runs `work({ name, kind })` in one repository after the other. One that fails does not stop the others, but the run ends red. */
export async function inEvery(what, work, repositories = REPOSITORIES) {
  for (const repository of repositories) {
    try {
      await inRepo(repository.name, () => work(repository));
    } catch (error) {
      console.log(`::error::${what}, ${repository.name}: ${error.message.slice(0, 500)}`);
      process.exitCode = 1;
    }
  }
}

export async function open(planned, create = createIssue) {
  for (const ticket of planned) {
    console.log(`  ${dryRun ? 'would open' : 'opens'}: ${ticket.title}`);
    if (!dryRun) await create(ticket);
  }
}
