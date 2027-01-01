// The roles of the agents (agents/roles/*.md) and the extra tools each one gets: its line `mcp:` names servers of
// agents/mcp.json, so the text of a role and what it really has cannot differ.
// Usage: node roles.mjs <role>     prints the server file for the model; fails for a role that does not exist
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SETTINGS } from './settings.mjs';

const folder = new URL('../../agents/', import.meta.url);
export const SERVERS = JSON.parse(readFileSync(new URL('mcp.json', folder), 'utf8'));
export const ROLES = readdirSync(new URL('roles/', folder)).map((f) => f.replace(/\.md$/, ''));

/** The fields at the top of a role: name, description, tools, mcp. */
export function headOf(role) {
  if (!ROLES.includes(role)) throw new Error(`"${role}" is no role in agents/roles`);
  const text = readFileSync(new URL(`roles/${role}.md`, folder), 'utf8').replaceAll('\r\n', '\n');
  return Object.fromEntries([...(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '').matchAll(/^(\w+): (.+)$/gm)].map((m) => [m[1], m[2]]));
}

/**
 * `needs` in mcp.json names the variable of a server's token; a project that has not set it works without the server.
 * A server that is only tried is switched off with `false` under `trials` in settings.json. `file` is for fetch-servers.mjs.
 */
export function serversOf(role, env = process.env, trials = SETTINGS.trials ?? {}) {
  const names = (headOf(role).mcp ?? 'none').split(',').map((n) => n.trim()).filter((n) => n !== 'none');
  const unknown = names.filter((n) => !SERVERS[n]);
  if (unknown.length) throw new Error(`agents/roles/${role}.md asks for ${unknown.join(', ')}, which agents/mcp.json does not have`);
  return {
    mcpServers: Object.fromEntries(names.map((n) => [n, SERVERS[n]]).filter(([n, s]) => trials[n] !== false && (!s.needs || env[s.needs]))
      .map(([n, { needs: _, file: __, ...server }]) => [n, server])),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(serversOf(process.argv[2])));
