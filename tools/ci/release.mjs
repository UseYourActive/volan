// Makes the release that CHANGELOG.md describes: its newest section with a version, when that version has no release yet.
// GitHub adds the list of merged pull requests below the text.
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/name GITHUB_SHA=... node tools/ci/release.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The first section "## [1.2.3] - 2026-12-26", or null. A heading that only looks like a version is an error, not a silence. */
export function newest(changelog) {
  for (const section of changelog.replaceAll('\r\n', '\n').split(/^## /m).slice(1)) {
    const [heading, ...lines] = section.split('\n');
    if (/^\[unreleased\]\s*$/i.test(heading)) continue;
    const version = /^\[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}\s*$/.exec(heading)?.[1];
    if (!version) throw new Error(`CHANGELOG.md: "${heading}" is not in the form "[1.2.3] - 2026-12-31"`);
    const notes = lines.join('\n').trim();
    if (!notes) throw new Error(`CHANGELOG.md: the section of ${version} is empty`);
    return { version, notes };
  }
  return null;
}

const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] });

/** Asks for this one release: the list of all shows a new one only some seconds later. */
function exists(tag, repository, run) {
  try {
    run(['api', `repos/${repository}/releases/tags/${tag}`]);
    return true;
  } catch (error) {
    if (/HTTP 404/.test(error.stderr)) return false;
    throw error;
  }
}

/** @returns {string} what happened, in one sentence */
export function release({ changelog, repository, commit, run = gh }) {
  const found = newest(changelog);
  if (!found) return 'No version yet';
  const tag = `v${found.version}`;
  if (exists(tag, repository, run)) return `${tag} is already released`;
  run(['release', 'create', tag, '--repo', repository, '--target', commit, '--title', tag, '--notes-file', '-', '--generate-notes'], found.notes);
  return `Released ${tag}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(release({ changelog: readFileSync('CHANGELOG.md', 'utf8'), repository: process.env.GITHUB_REPOSITORY, commit: process.env.GITHUB_SHA }));
}
