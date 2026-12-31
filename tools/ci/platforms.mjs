// Fails when a published image does not start on every platform we use: x64 for the computers, ARM for the server.
// Reads what the registry holds, so a build that left out a platform is noticed before it is signed.
// Usage: docker buildx imagetools inspect --raw <name>@<digest> | node tools/ci/platforms.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const PLATFORMS = ['linux/amd64', 'linux/arm64'];

/**
 * The platforms of an index, without the entries unknown/unknown: those are the list of parts and the proof of origin.
 * A variant is left out, because linux/arm64 and linux/arm64/v8 are the same.
 */
export function platformsOf(raw) {
  let manifest;
  try { manifest = JSON.parse(raw); } catch { throw new Error('The registry did not answer with a manifest'); }
  if (!Array.isArray(manifest?.manifests)) throw new Error(`This is a single manifest without an index, so it does not hold ${PLATFORMS.join(' and ')}`);
  return manifest.manifests
    .map(({ platform }) => `${platform?.os ?? 'unknown'}/${platform?.architecture ?? 'unknown'}`)
    .filter((name) => name !== 'unknown/unknown');
}

/** @returns {string[]} the platforms found; an error names those that are missing */
export function check(raw) {
  const found = platformsOf(raw);
  const missing = PLATFORMS.filter((p) => !found.includes(p));
  if (missing.length) throw new Error(`Missing: ${missing.join(', ')}. Found: ${found.join(', ') || 'none'}`);
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(`Platforms: ${check(readFileSync(0, 'utf8')).join(', ')}`);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
