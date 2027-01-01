// The menu of the site, from the files there are: a new document needs no entry anywhere.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Folders in the order of the menu. One without documents is left out. */
const PARTS = [
  ['business', 'Why it is worth it'], ['architecture', 'How it is built'], ['use-cases', 'What people do with it'], ['specifications', 'What exactly it does'], ['how-to', 'How to do it'],
  ['decisions', 'Why it is so'], ['quality', 'How good it must be'], ['changes', 'What is being changed'], ['debt', 'What is not right yet'],
  ['faults', 'What broke, and why'], ['knowledge', 'What everybody forgets'],
];

export function titleOf(text, file) {
  return /^# (.+)$/m.exec(text.replace(/^---\n[\s\S]*?\n---\n/, ''))?.[1].replace(/`/g, '') ?? file;
}

export function sidebar(docs) {
  const title = (path) => titleOf(readFileSync(join(docs, path), 'utf8').replaceAll('\r\n', '\n'), path);
  const items = (folder) => (existsSync(join(docs, folder)) ? readdirSync(join(docs, folder)) : [])
    .filter((f) => f.endsWith('.md') && f !== 'README.md').sort().map((f) => ({ text: title(`${folder}/${f}`), link: `/${folder}/${f.slice(0, -3)}` }));
  return [
    { text: 'Start here', items: [
      { text: 'Overview', link: '/' }, { text: 'Is everything running?', link: '/health' }, { text: 'Status', link: '/status' },
      { text: 'Words', link: '/glossary' }, { text: 'What it must do', link: '/requirements' }, { text: 'Open questions', link: '/open-questions' },
    ] },
    ...PARTS.map(([folder, text]) => ({ text, collapsed: folder !== 'architecture', items: items(folder) })).filter((p) => p.items.length),
  ];
}
