// Every setting the service needs is there for each environment, and nothing else is.
import { files, lineOf, read } from './lib.mjs';

const SOURCE = 'app/src/main/resources/application.properties';

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

export function check(root) {
  const source = read(root, SOURCE);
  const all = files(root, /^assembly-kubernetes\/overlays\/[^/]+\/settings\.env$/);
  if (source === null || !all.length) return { skipped: 'no service with environments' };
  const needed = new Map();
  for (const line of source.split('\n')) {
    if (/^\s*#/.test(line) || /^%(?!prod\.)/.test(line)) continue;
    // ${NAME} is needed, ${NAME:value} may be left out.
    for (const [, name, rest] of line.matchAll(/\$\{([A-Z][A-Z0-9_]*)(:[^}]*)?\}/g)) needed.set(name, needed.get(name) || !rest);
  }
  const deployment = read(root, 'assembly-kubernetes/base/deployment.yaml') ?? '';
  const secret = new Set([...deployment.matchAll(/- name: ([A-Z][A-Z0-9_]*)\s+valueFrom:/g)].map((m) => m[1]));
  const problems = [];
  for (const file of all) {
    const text = read(root, file);
    const given = new Map([...text.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => [m[1], lineOf(text, m.index)]));
    for (const [name, required] of needed) {
      if (required && !given.has(name) && !secret.has(name)) problems.push({ file, text: `${name} is missing: ${SOURCE} needs it` });
    }
    for (const [name, line] of given) {
      if (secret.has(name)) problems.push({ file, line, text: `${name} comes from a Secret and must not stand here` });
      else if (!needed.has(name)) problems.push({ file, line, text: `${name} is set, but nothing reads it` });
    }
  }
  return { problems, looked: all.length };
}
