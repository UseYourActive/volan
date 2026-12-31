// Makes the release that CHANGELOG.md describes: its newest section with a version, when that version has no release yet.
// GitHub adds the list of merged pull requests below the text. When the release has no app yet, its numbers go to the
// jobs of release.yml that build and attach one.
// Usage: GH_TOKEN=... GITHUB_REPOSITORY=owner/name GITHUB_SHA=... node tools/ci/release.mjs
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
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

/** The number by which Android knows which version is newer. Three digits for each part, so more than 999 has no place. */
export function versionCode(version) {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number);
  if (!parts) throw new Error(`"${version}" is not a version like 1.2.3`);
  if (parts.some((p) => p > 999)) throw new Error(`${version}: no part of a version may be above 999, because the number of the app has no place for it`);
  const [major, minor, patch] = parts;
  return major * 1_000_000 + minor * 1_000 + patch;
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
  versionCode(found.version); // refused before there is a tag
  const tag = `v${found.version}`;
  if (exists(tag, repository, run)) return `${tag} is already released`;
  run(['release', 'create', tag, '--repo', repository, '--target', commit, '--title', tag, '--notes-file', '-', '--generate-notes'], found.notes);
  return `Released ${tag}`;
}

/** The numbers of the app that the release of this version still needs, or null when it has one. */
export function missingApp({ changelog, repository, run = gh }) {
  const version = newest(changelog)?.version;
  if (!version) return null;
  const { assets } = JSON.parse(run(['api', `repos/${repository}/releases/tags/v${version}`]));
  return assets.some((a) => a.name.endsWith('.apk')) ? null : { version, code: versionCode(version) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = { changelog: readFileSync('CHANGELOG.md', 'utf8'), repository: process.env.GITHUB_REPOSITORY, commit: process.env.GITHUB_SHA };
  console.log(release(input));
  const app = missingApp(input);
  if (app && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${app.version}\ncode=${app.code}\n`);
}
