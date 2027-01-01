// Shared by all checks. A check exports check(root, options) and returns { problems, looked } or { skipped }.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** Every file that is in Git or would be added; -z because Git otherwise rewrites names that are not plain letters. */
export function files(root, pattern = /./) {
  return [...new Set(git(root, ['ls-files', '-z', '-co', '--exclude-standard']).split('\0'))]
    .filter((f) => f && pattern.test(f)).sort();
}

/**
 * The parts of the project that stand in folders of this repository, when it holds the whole project
 * (agents/repositories.json). Empty where every part has a repository of its own.
 */
export function partsIn(root) {
  const text = read(root, 'agents/repositories.json');
  return (text ? JSON.parse(text).repositories : []).flatMap((r) => r.parts ?? []).filter((p) => p.folder && existsSync(join(root, p.folder)));
}

/** The text of a file, or null when it was deleted meanwhile. */
export function read(root, file) {
  try { return readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n'); } catch { return null; }
}

/** Files below root that this branch changed or removed compared with base. A moved file counts as removed. */
export function changedOrRemoved(root, base) {
  return git(root, ['diff', '--relative', '-z', '--name-only', '--no-renames', '--diff-filter=MD', `${base}...HEAD`]).split('\0').filter(Boolean);
}

/** Every file that did not exist where this branch left base, committed or not. A moved file counts as new. */
export function added(root, base, pattern = /./) {
  const before = new Set(git(root, ['ls-tree', '-r', '-z', '--name-only', git(root, ['merge-base', base, 'HEAD']).trim()]).split('\0'));
  return files(root, pattern).filter((f) => !before.has(f));
}

/** The full messages of the commits that this branch adds; merges are left out. */
export function commitMessages(root, base) {
  return git(root, ['log', '--no-merges', '-z', '--format=%h %B', `${base}..HEAD`]).split('\0').filter((m) => m.trim())
    .map((m) => ({ id: m.slice(0, m.indexOf(' ')), message: m.slice(m.indexOf(' ') + 1).trim() }));
}

export const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Markdown without code, with the line breaks kept so that line numbers stay right. */
export function withoutCode(text) {
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  return text.replace(/^( *)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ *\2[^\n]*$/gm, blank).replace(/(`+)[^`\n]+?\1/g, blank);
}
