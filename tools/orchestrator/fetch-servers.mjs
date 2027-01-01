// Before an agent run: fetches the program of a tool that is one file (`file` in agents/mcp.json: its address and SHA-256)
// and puts its path where the arguments say {file}. A tool whose file does not come, or is another one, is taken out of
// the list with a warning: the run goes on without it.
// Usage: node fetch-servers.mjs < servers.json > ready.json     reads what roles.mjs prints; warnings go to the other output
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { SERVERS } from './roles.mjs';

/** All tries together: a run does not wait longer than this for a tool it can do without. */
export const PATIENCE_MS = 15_000;

async function download({ url, sha256 }, { fetcher, patience, pause }) {
  const signal = AbortSignal.timeout(patience);
  for (;;) {
    let wrong;
    try {
      const answer = await fetcher(url, { signal });
      if (answer.ok) {
        const bytes = Buffer.from(await answer.arrayBuffer());
        if (createHash('sha256').update(bytes).digest('hex') === sha256) return bytes;
        wrong = 'the file has another SHA-256';
      } else wrong = `answer ${answer.status}`;
    } catch (error) {
      wrong = error.message;
    }
    // Another file or a wrong address stays what it is; a refusal or a lost connection may pass.
    if (signal.aborted || /SHA-256|answer 4(?!08|29)/.test(wrong)) throw new Error(wrong);
    await sleep(pause);
  }
}

/** The servers of a run, ready to start, with their files in `folder`; and why others are missing. */
export async function fetchServers(servers, folder, { known = SERVERS, fetcher = fetch, patience = PATIENCE_MS, pause = 2_000 } = {}) {
  const ready = {};
  const warnings = [];
  await Promise.all(Object.entries(servers).map(async ([name, server]) => {
    const file = known[name]?.file;
    if (!file) return;
    try {
      const path = resolve(join(folder, file.url.split('/').at(-1)));
      writeFileSync(path, await download(file, { fetcher, patience, pause }));
      ready[name] = { ...server, args: server.args.map((a) => a.replaceAll('{file}', path)) };
    } catch (error) {
      warnings.push(`The run goes on without the tool ${name}: ${error.message}`);
    }
  }));
  const kept = Object.entries(servers).filter(([name]) => !known[name]?.file || ready[name]);
  return { servers: Object.fromEntries(kept.map(([name, server]) => [name, ready[name] ?? server])), warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { mcpServers } = JSON.parse(readFileSync(0, 'utf8'));
  const { servers, warnings } = await fetchServers(mcpServers, mkdtempSync(join(tmpdir(), 'servers-')));
  for (const warning of warnings) console.error(`::warning::${warning}`);
  console.log(JSON.stringify({ mcpServers: servers }));
}
