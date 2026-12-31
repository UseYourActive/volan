// Runs Terraform in its own container, so that everybody and the pipeline have the same version.
// Usage: node tools/iac/terraform.mjs fmt|validate|test|lock             for the whole repository
//        node tools/iac/terraform.mjs <environment>/<module> <command> ...   for one state, for example test/messaging plan
// IAC_NETWORK: the network of Docker to work in, to reach the AWS on this computer.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const IMAGE = 'hashicorp/terraform:1.17.3@sha256:6d6999dfef9c3b8c2e2b34bd13cd8c5f856b17565933d505c62add4893891a0f';
const CLOUD = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'AWS_REGION'];

const folders = (path) => (existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []);
export const states = (root) => folders(join(root, 'environments')).flatMap((e) => folders(join(root, 'environments', e)).map((m) => `${e}/${m}`)).sort();
const modules = (root) => folders(join(root, 'modules')).sort();

/**
 * The provider (700 MB) is kept in a volume of Docker and shared by all states.
 * @param {string} folder below the root
 * @param {object} options network: the network of Docker to work in; quiet: return the output instead of showing it
 */
export function terraform(root, folder, args, { network, quiet = false, script = null } = {}) {
  const key = folder.replaceAll('/', '-');
  const command = ['run', '--rm', ...(network ? ['--network', network] : []),
    '--volume', `${resolve(root)}:/iac`, '--volume', 'volan-terraform:/cache', '--workdir', `/iac/${folder}`,
    '--env', 'TF_PLUGIN_CACHE_DIR=/cache/providers', '--env', 'TF_PLUGIN_CACHE_MAY_BREAK_DEPENDENCY_LOCK_FILE=1', '--env', `TF_DATA_DIR=/cache/data/${key}`,
    '--env', 'TF_IN_AUTOMATION=1', '--env', 'CHECKPOINT_DISABLE=1',
    ...CLOUD.filter((n) => process.env[n]).flatMap((n) => ['--env', n]),
    '--entrypoint', 'sh', IMAGE, '-ec', `mkdir -p /cache/providers; ${script ?? 'exec terraform "$@"'}`, 'terraform', ...args];
  return new Promise((done, fail) => {
    const child = spawn('docker', command, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { output += d; if (!quiet) process.stdout.write(d); });
    child.on('error', fail);
    child.on('close', (code) => done({ code, output }));
  });
}

const INIT = 'terraform init -backend=false -input=false -no-color > /tmp/init 2>&1 || { cat /tmp/init; exit 1; };';
const WHOLE = {
  fmt: (root) => [{ name: 'fmt', folder: '.', args: ['fmt', '-recursive', ...(process.env.CI ? ['-check', '-diff'] : [])] }],
  validate: (root) => states(root).map((s) => ({ name: s, folder: `environments/${s}`, script: `${INIT} terraform validate -no-color` })),
  test: (root) => modules(root).filter((m) => existsSync(join(root, 'modules', m, 'tests'))).map((m) => ({ name: m, folder: `modules/${m}`, script: `${INIT} terraform test -no-color` })),
  // For Linux on both processors: Terraform runs only in its container.
  lock: (root) => states(root).map((s) => ({ name: s, folder: `environments/${s}`, script: 'terraform get > /dev/null; exec terraform providers lock -platform=linux_amd64 -platform=linux_arm64' })),
};

export async function main(root, [what, ...args]) {
  if (WHOLE[what] && !args.length) {
    // The first alone, because it may have to fetch the provider; then the others at the same time.
    const [first, ...others] = WHOLE[what](root);
    const run = async (x) => ({ ...x, ...(await terraform(root, x.folder, x.args ?? [], { script: x.script, quiet: true })) });
    const results = [await run(first), ...await Promise.all(others.map(run))];
    for (const r of results) console.log(`${r.code ? 'FAIL' : 'ok  '}  ${what} ${r.name}${r.code ? `\n${r.output}` : ''}`);
    return results.some((r) => r.code) ? 1 : 0;
  }
  if (!states(root).includes(what) || !args.length) {
    console.error(`First word: fmt, validate, test, lock, or one of ${states(root).join(', ')} with a command of Terraform`);
    return 2;
  }
  const { code } = await terraform(root, `environments/${what}`, args, { network: process.env.IAC_NETWORK });
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.cwd(), process.argv.slice(2));
