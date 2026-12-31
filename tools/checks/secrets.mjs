// No password, key or certificate enters Git. Only the place is printed, never the value.
import { files, lineOf, read } from './lib.mjs';

const FORBIDDEN = /(^|\/)(\.env(\.(?!example$|sample$)[^/]+)?|[^/]+\.(p12|pfx|jks|keystore|key)|id_(rsa|ed25519|ecdsa))$/i;
const PATTERNS = [
  ['a private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['an AWS key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ['an API key', /\bsk-[A-Za-z0-9_-]{32,}/],
  ['a password in an address', /\b[a-z][a-z0-9+]*:\/\/[^\s:/@${}<>"']+:(?!(?:password|postgres|test|local|example|changeme)@)[^\s:/@${}<>"']{8,}@/i],
];
const BINARY = /\.(png|jpe?g|gif|ico|pdf|woff2?|jar|zip|gz|docx?|xlsx?)$/i;

/** Names of values in a Kubernetes Secret that can be read; SOPS writes ENC[...] when they are encrypted. */
function readable(document) {
  if (!/^kind:\s*Secret\s*$/m.test(document)) return [];
  const names = [];
  let inside = false;
  for (const line of document.split('\n')) {
    if (/^(data|stringData):/.test(line)) inside = true;
    else if (/^\S/.test(line)) inside = false;
    else if (inside) {
      const value = /^\s+([\w.-]+):\s*(\S.*)$/.exec(line);
      if (value && !(/^sops:/m.test(document) && /^["']?ENC\[/.test(value[2]))) names.push(value[1]);
    }
  }
  return names;
}

export function check(root) {
  const all = files(root);
  const problems = [];
  for (const file of all) {
    if (FORBIDDEN.test(file)) { problems.push({ file, text: 'is a file for secrets and must not be in Git' }); continue; }
    if (BINARY.test(file)) continue;
    const text = read(root, file) ?? '';
    for (const [what, pattern] of PATTERNS) {
      const m = pattern.exec(text);
      if (m) problems.push({ file, line: lineOf(text, m.index), text: `looks like ${what}` });
    }
    if (/\.ya?ml$/.test(file)) {
      for (const name of text.split(/^---\s*$/m).flatMap(readable)) problems.push({ file, text: `the Secret value "${name}" is not encrypted` });
    }
  }
  return { problems, looked: all.length };
}
