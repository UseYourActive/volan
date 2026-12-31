// Pipelines are pinned, limited in rights and time, and never run text that a stranger can write.
import { files, read } from './lib.mjs';

const UNSEEN = 'a failure that nobody sees: handle it or let the job fail';
const LINE_RULES = [
  [/^\s*(?:-\s+)?uses:\s*(?!\.\/)(?!docker:\/\/)\S+?@(?![0-9a-f]{40}\b)\S+/, 'pin the action to a full commit SHA with the version as a comment; a tag can be moved'],
  [/\$\{\{[^}]*(?:github\.head_ref|github\.event\.(?!repository\.name\b)[a-z_.]*(?:title|body|head\.ref|head\.label|name|email|message))\b[^}]*\}\}/, 'text that anybody can write would run as code or be trusted: pass it through env and quote it', /^\s*[A-Z][A-Z0-9_]*:\s/],
  [/(?:^|[\s;&|(])npx\s/, 'npx can fetch any version on demand: use an npm script with a lock file'],
  [/\bcurl\b(?=.*\s-[a-zA-Z]*L)(?!.*--proto)/, "a curl that follows redirects needs --proto '=https'"],
  [/\|\|\s*true\b/, UNSEEN],
];

/** A step may go on after a failure only when something later reads how it ended. */
function unseen(text) {
  const lines = text.split('\n');
  return lines.flatMap((line, i) => {
    const indent = /^( +)continue-on-error:\s*true\b/.exec(line)?.[1].length;
    if (!indent) return /^\s*- continue-on-error:\s*true\b/.test(line) ? [i + 1] : [];
    let from = i;
    while (from > 0 && !lines[from].startsWith(`${' '.repeat(indent - 2)}- `)) from--;
    let to = i;
    while (to < lines.length && (to === i || lines[to].startsWith(' '.repeat(indent)))) to++;
    const id = /^\s+(?:- )?id:\s*([\w-]+)/m.exec(lines.slice(from, to).join('\n'))?.[1];
    return id && text.includes(`steps.${id}.outcome`) ? [] : [i + 1];
  });
}

/** The jobs of a workflow with their text, found by indentation. */
function jobs(text) {
  const start = text.search(/^jobs:\s*$/m);
  if (start < 0) return [];
  const before = text.slice(0, start).split('\n').length;
  const result = [];
  text.slice(start).split('\n').slice(1).every((line, i) => {
    if (/^\S/.test(line) && !line.startsWith('#')) return false;
    const name = /^ {2}([\w-]+):\s*(?:#.*)?$/.exec(line);
    if (name) result.push({ name: name[1], line: before + i + 1, text: '' });
    else if (result.length) result.at(-1).text += `${line}\n`;
    return true;
  });
  return result;
}

export function check(root) {
  const all = files(root, /^\.github\/(workflows\/[^/]+|actions\/.+\/action)\.ya?ml$/);
  if (!all.length) return { skipped: 'no pipelines' };
  const problems = [];
  for (const file of all) {
    const text = read(root, file) ?? '';
    text.split('\n').forEach((line, i) => {
      if (/^\s*#/.test(line)) return;
      for (const [pattern, why, allowed] of LINE_RULES) {
        if (pattern.test(line) && !allowed?.test(line)) problems.push({ file, line: i + 1, text: why });
      }
    });
    for (const line of unseen(text)) problems.push({ file, line, text: UNSEEN });
    if (!file.startsWith('.github/workflows/')) continue;
    if (!/^permissions:/m.test(text)) problems.push({ file, text: 'needs permissions at the top; without them the token may do everything' });
    for (const job of jobs(text)) {
      if (!/^ {4}uses:/m.test(job.text) && !/^ {4}timeout-minutes:/m.test(job.text)) problems.push({ file, line: job.line, text: `the job ${job.name} needs timeout-minutes, or a hanging step runs for hours` });
    }
  }
  return { problems, looked: all.length };
}
