// A change of an offered contract never breaks a client. What breaks one becomes a new version next to the old one.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { changedOrRemoved, files, read } from './lib.mjs';

const OASDIFF = 'tufin/oasdiff@sha256:4b79ed1648cd9a4552d3cc1d81973fd1545d14f937ac183c8b7fb426799917cd';
const OFFERED = /^api-management\/offered\/.+\/openapi\.ya?ml$/;

const old = (root, base, file) => {
  // The point where the branch began: what others merged meanwhile is not our change.
  const start = spawnSync('git', ['merge-base', base, 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
  const shown = spawnSync('git', ['show', `${start}:./${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (shown.status !== 0) throw new Error(shown.stderr.trim());
  return shown.stdout;
};

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root, { base } = {}) {
  if (!files(root, OFFERED).length) return { skipped: 'no offered contract' };
  if (!base) return { skipped: 'no base branch to compare with (--base origin/main)' };
  const changed = changedOrRemoved(root, base).filter((f) => OFFERED.test(f));
  const problems = [];
  for (const file of changed) {
    const now = read(root, file);
    if (now === null) {
      problems.push({ file, text: 'the contract was removed; clients may still use it. Say it in the pull request and let a person merge it' });
      continue;
    }
    const dir = mkdtempSync(join(tmpdir(), 'contract-'));
    try {
      writeFileSync(join(dir, 'old.yaml'), old(root, base, file));
      writeFileSync(join(dir, 'new.yaml'), now);
      const run = spawnSync('docker', ['run', '--rm', '--network', 'none', '-v', `${dir}:/c:ro`, OASDIFF, 'breaking', '/c/old.yaml', '/c/new.yaml', '--format', 'json', '--fail-on', 'WARN'], { encoding: 'utf8' });
      // 0 nothing found, 1 something found; everything else means that it did not run.
      if (run.error || ![0, 1].includes(run.status)) throw new Error(`oasdiff: ${run.error?.message ?? run.stderr.trim()}`);
      for (const found of JSON.parse(run.stdout || '[]') ?? []) {
        problems.push({ file, text: `breaks clients: ${found.operation ?? ''} ${found.path ?? ''} ${found.text}`.replace(/\s+/g, ' ') });
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return { problems, looked: changed.length };
}
