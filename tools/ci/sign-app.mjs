// Signs the app of a release and attaches it. The only code of the repository that runs beside the key, so it imports
// nothing else from it. The key is a file only while it is needed, readable for this user, and deleted also after a failure.
// Usage: VERSION=1.2.3 VERSION_CODE=1002003 ANDROID_KEYSTORE=<Base64> ANDROID_KEYSTORE_PASSWORD=... ANDROID_CERTIFICATE_SHA256=...
//          node tools/ci/sign-app.mjs sign <unsigned.apk> <new folder>     without the key: a sentence, and no file
//        VERSION=1.2.3 GH_TOKEN=... GITHUB_REPOSITORY=owner/name node tools/ci/sign-app.mjs attach <folder>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const KEY = ['ANDROID_KEYSTORE', 'ANDROID_KEYSTORE_PASSWORD'];
const FINGERPRINT = 'ANDROID_CERTIFICATE_SHA256';

/** The name of the file in the release. */
export function fileOf(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error(`"${version}" is not a version like 1.2.3`);
  return `volan-${version}.apk`;
}

/** The newest build tools without "-rc" that are installed. */
function buildTools(home = process.env.ANDROID_HOME) {
  if (!home) throw new Error('ANDROID_HOME does not say where the Android tools are.');
  const versions = readdirSync(join(home, 'build-tools')).filter((v) => /^\d+\.\d+\.\d+$/.test(v));
  if (!versions.length) throw new Error('No build tools are installed in ANDROID_HOME.');
  return join(home, 'build-tools', versions.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
}

/** Runs one of the Android tools. It sees nothing of the key but what `secret` hands it, and an error names only what the tool said. */
export function tool(name, args, secret = {}) {
  const folder = buildTools();
  const { JAVA_HOME } = process.env;
  // The jar and not the script beside it, which on Windows only a shell can start
  const [command, before] = name === 'apksigner'
    ? [JAVA_HOME ? join(JAVA_HOME, 'bin', 'java') : 'java', ['-jar', join(folder, 'lib', 'apksigner.jar')]] : [join(folder, name), []];
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !KEY.includes(k)));
  try {
    return execFileSync(command, [...before, ...args], { encoding: 'utf8', env: { ...env, ...secret }, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    throw new Error(`${name} ${args[0]} failed: ${error.stderr || error.stdout || error.code}`);
  }
}

/** The fingerprints of all certificates in the answer of `apksigner verify --print-certs`, each once. */
export const fingerprints = (answer) => [...new Set([...answer.matchAll(/certificate SHA-256 digest: ([0-9a-f]{64})\b/g)].map((m) => m[1]))];

/**
 * @param {{ unsigned: string, folder: string, version: string, code: string|number, env: object, run?: typeof tool }} input
 * @returns {string|null} the signed file, or null when there is no key
 */
export function sign({ unsigned, folder, version, code, env, run = tool }) {
  const name = fileOf(version);
  if (KEY.every((k) => !env[k])) return null;
  const missing = [...KEY, FINGERPRINT].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Only a part of the key is there; missing: ${missing.join(', ')}`);
  // keytool writes it with colons and in capital letters
  const expected = env[FINGERPRINT].replace(/[:\s]/g, '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new Error(`${FINGERPRINT} is not a SHA-256 fingerprint: it needs 64 hexadecimal digits`);

  const badging = run('aapt2', ['dump', 'badging', unsigned]);
  const [, builtCode, builtName] = /versionCode='(\d*)' versionName='([^']*)'/.exec(badging) ?? [];
  if (builtName !== version || builtCode !== String(code)) throw new Error(`The app says it is ${builtName} (${builtCode}), expected ${version} (${code})`);

  mkdirSync(folder); // fails when it is there: nothing old may be attached
  const secret = mkdtempSync(join(tmpdir(), 'signing-'));
  const signed = join(folder, name);
  try {
    const keystore = join(secret, 'key.p12');
    const aligned = join(secret, 'aligned.apk');
    writeFileSync(keystore, Buffer.from(env.ANDROID_KEYSTORE, 'base64'), { mode: 0o600 });
    run('zipalign', ['-P', '16', '-f', '4', unsigned, aligned]);
    run('apksigner', ['sign', '--ks', keystore, '--ks-pass', 'env:ANDROID_KEYSTORE_PASSWORD', '--key-pass', 'env:ANDROID_KEYSTORE_PASSWORD',
      '--v4-signing-enabled', 'false', '--out', signed, aligned], { ANDROID_KEYSTORE_PASSWORD: env.ANDROID_KEYSTORE_PASSWORD });
    run('zipalign', ['-c', '-P', '16', '4', signed]);
    const found = fingerprints(run('apksigner', ['verify', '--print-certs', signed]));
    if (found.length !== 1 || found[0] !== expected) throw new Error(`The key does not fit ${FINGERPRINT}: expected ${expected}, the app has ${found.join(', ') || 'none'}`);
    // The form that `sha256sum --check` reads
    writeFileSync(`${signed}.sha256`, `${createHash('sha256').update(readFileSync(signed)).digest('hex')}  ${name}\n`);
    return signed;
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    throw error;
  } finally {
    rmSync(secret, { recursive: true, force: true });
  }
}

export const withoutKey = (version) => `The release v${version} has no app, because the key that signs it is not there yet. The key comes with ticket #87; after that, start this workflow by hand and it attaches the app.`;

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** The app comes last: a release with an app is finished, one with only a checksum is not. An app is never replaced. */
export function attach({ folder, version, repository, run = gh }) {
  const tag = `v${version}`;
  const app = join(folder, fileOf(version));
  const there = JSON.parse(run(['api', `repos/${repository}/releases/tags/${tag}`])).assets.map((a) => a.name);
  if (there.includes(fileOf(version))) throw new Error(`${tag} already has an app, and it is never replaced`);
  run(['release', 'upload', tag, `${app}.sha256`, '--repo', repository, '--clobber']);
  run(['release', 'upload', tag, app, '--repo', repository]);
  return `Attached ${fileOf(version)} to ${tag}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...paths] = process.argv.slice(2);
  const { env } = process;
  try {
    if (command === 'sign') {
      const signed = sign({ unsigned: paths[0], folder: paths[1], version: env.VERSION, code: env.VERSION_CODE, env });
      console.log(signed ? `Signed ${signed}, and the fingerprint is the expected one` : `::warning::${withoutKey(env.VERSION)}`);
      if (signed && env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, 'signed=true\n');
      if (!signed && env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${withoutKey(env.VERSION)}\n`);
    } else if (command === 'attach') {
      console.log(attach({ folder: paths[0], version: env.VERSION, repository: env.GITHUB_REPOSITORY }));
    } else throw new Error(`Unknown: ${command}. The head of this file says what there is.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
