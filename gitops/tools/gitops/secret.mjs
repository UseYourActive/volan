// Keeps secrets encrypted in Git. Only the cluster of an environment, and whoever has its key, can open them.
// Usage: node tools/gitops/secret.mjs key <environment>        makes the key of an environment, once
//        node tools/gitops/secret.mjs set <environment> <namespace>/<secret> <name> [<name> ...]
//   asks for each value; an empty answer makes a random one. Values never stand in the command, because shells remember it.
// Encrypting needs only the public key in .sops.yaml, so everybody can add a secret and nobody can read the others.
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const FIELD = /^[A-Za-z0-9._-]+$/;
export const IMAGE = 'ghcr.io/getsops/sops:v3.13.3-alpine@sha256:ae501277bf742f1662e0f881f43dd8fd6798b489a8058e921dbf6cda597140ea';

const LETTERS = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
/** The way age writes its keys (Bech32, BIP 173). */
export function bech32(prefix, bytes) {
  const checksum = (values) => {
    let c = 1;
    for (const v of values) {
      const top = c >>> 25;
      c = ((c & 0x1ffffff) << 5) ^ v;
      [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach((g, i) => { if ((top >>> i) & 1) c ^= g; });
    }
    return c;
  };
  const data = [];
  let bits = 0;
  let value = 0;
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xfff;
    for (bits += 8; bits >= 5; bits -= 5) data.push((value >>> (bits - 5)) & 31);
  }
  if (bits) data.push((value << (5 - bits)) & 31);
  const head = [...prefix].map((c) => c.charCodeAt(0));
  const sum = checksum([...head.map((c) => c >> 5), 0, ...head.map((c) => c & 31), ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  return `${prefix}1${[...data, ...[5, 4, 3, 2, 1, 0].map((i) => (sum >>> (5 * i)) & 31)].map((d) => LETTERS[d]).join('')}`;
}

export function newKey() {
  const { d, x } = generateKeyPairSync('x25519').privateKey.export({ format: 'jwk' });
  return { publicKey: bech32('age', Buffer.from(x, 'base64url')), privateKey: bech32('age-secret-key-', Buffer.from(d, 'base64url')).toUpperCase() };
}

/** Everything can be read except the values, so that a review sees which secrets change. */
export function encrypt(yaml, publicKey) {
  return execFileSync('docker', ['run', '--rm', '--interactive', IMAGE, '--encrypt', '--age', publicKey, '--encrypted-regex', '^(data|stringData)$',
    '--input-type', 'yaml', '--output-type', 'yaml', '/dev/stdin'], { input: yaml, encoding: 'utf8' });
}

export const secret = (namespace, name, values) => `apiVersion: v1
kind: Secret
metadata:
  name: ${name}
  namespace: ${namespace}
stringData:
${Object.entries(values).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}\n`).join('')}`;

const rules = (root) => (existsSync(join(root, '.sops.yaml')) ? readFileSync(join(root, '.sops.yaml'), 'utf8').replaceAll('\r\n', '\n') : 'creation_rules:\n');
export const publicKeyOf = (text, environment) => new RegExp(`path_regex: \\^secrets/${environment}/\\n\\s+encrypted_regex: .*\\n\\s+age: (age1\\S+)`).exec(text)?.[1];

function ask(question) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Shows the question and nothing of the answer
  terminal._writeToOutput = (text) => { if (text.includes(question)) process.stdout.write(question); };
  return new Promise((done) => terminal.question(question, (answer) => { terminal.close(); process.stdout.write('\n'); done(answer); }));
}

async function main(root, [command, environment, target, ...fields]) {
  if (!['test', 'prod'].includes(environment)) throw new Error('Name test or prod. The secrets of the local cluster are made when it starts.');
  if (command === 'key') {
    if (publicKeyOf(rules(root), environment)) throw new Error(`${environment} has a key already. A new one could not open the secrets that are there.`);
    const { publicKey, privateKey } = newKey();
    const path = join('.local', `${environment}.key`);
    mkdirSync(join(root, '.local'), { recursive: true });
    writeFileSync(join(root, path), `${privateKey}\n`, { mode: 0o600 });
    writeFileSync(join(root, '.sops.yaml'), `${rules(root)}  - path_regex: ^secrets/${environment}/\n    encrypted_regex: ^(data|stringData)$\n    age: ${publicKey}\n`);
    console.log(`The key is in ${path}, which never enters Git. Now:
1. Put it into your password manager. Without it nobody can open the secrets of ${environment} again.
2. Give it to the cluster: kubectl -n argocd create secret generic sops-age --from-file=key=${path.replaceAll('\\', '/')}
3. Delete the file.`);
  } else if (command === 'set') {
    const [namespace, name, more] = (target ?? '').split('/');
    if (!NAME.test(namespace ?? '') || !NAME.test(name ?? '') || more || !fields.length || !fields.every((f) => FIELD.test(f))) throw new Error('Like this: set test shop-test/orders-db app-user app-password');
    const publicKey = publicKeyOf(rules(root), environment);
    if (!publicKey) throw new Error(`${environment} has no key yet: node tools/gitops/secret.mjs key ${environment}`);
    const values = {};
    for (const field of fields) {
      // The collectors sign in to OpenObserve with both in one line
      if (field === 'header' && values.email && values.password) values.header = `Basic ${Buffer.from(`${values.email}:${values.password}`).toString('base64')}`;
      else values[field] = (await ask(`${field} (hidden, empty = random): `)) || randomBytes(24).toString('base64url');
    }
    writeFileSync(join(root, 'secrets', environment, `${name}.yaml`), encrypt(secret(namespace, name, values), publicKey));
    console.log(`secrets/${environment}/${name}.yaml is written.`);
  } else throw new Error('Use key or set');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.cwd(), process.argv.slice(2)); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
