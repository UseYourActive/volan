// The client on this computer, without any service: the sign-in and the cars are played.
//   node localdeployment/local.mjs dev      the pages with every change at once: http://127.0.0.1:4200/app/   (npm start)
//   node localdeployment/local.mjs image    the real image, as it will run:      http://127.0.0.1:4201/app/   (needs Docker)
//   node localdeployment/local.mjs stop     removes a container that stayed, which happens on Windows after the browser tests
// The first two run until you stop them. The whole project with the real services: tools/local/cluster.mjs in the devtools.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, request as call } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { garage } from './stand-ins/garage.mjs';
import { login } from './stand-ins/login.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const PORTS = { front: 4201, login: 4202, image: 4203 };
const NAME = 'volan-web-local';
const IMAGE = 'web-app:local';

/** What the gateway does in the cluster: one address for the pages and the services. */
function front(services, reports) {
  return createServer(async (request, answer) => {
    const url = new URL(request.url, `http://127.0.0.1:${PORTS.front}`);
    let body = '';
    for await (const chunk of request) body += chunk;
    if (url.pathname === '/v1/logs' && request.method === 'POST') { // the collector of the errors
      reports.push(JSON.parse(body));
      return answer.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    }
    if (url.pathname === '/reports') return answer.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(reports));
    const service = Object.entries(services).find(([path]) => url.pathname.startsWith(path))?.[1];
    if (service) {
      const { status, type, body: text } = service({ method: request.method, url, headers: request.headers, body });
      if (text === undefined) return answer.writeHead(status).end();
      return answer.writeHead(status, { 'content-type': type }).end(JSON.stringify(text));
    }
    const behind = call({ port: PORTS.image, host: '127.0.0.1', path: request.url, method: request.method, headers: request.headers }, (a) => {
      answer.writeHead(a.statusCode, a.headers);
      a.pipe(answer);
    });
    behind.on('error', () => answer.writeHead(502).end('The image does not answer'));
    return behind.end(body);
  });
}

const TENTATIVE = 0x40;
const DUPLICATE = 0x08; // stays tentative for ever, so nobody waits for it
/** Whether Linux still checks a new address of the network, from the text of /proc/net/if_inet6. */
export const networkIsChanging = (addresses) => addresses.split('\n').some((line) => {
  const flags = parseInt(line.trim().split(/\s+/)[4], 16);
  return (flags & TENTATIVE) !== 0 && (flags & DUPLICATE) === 0;
});

/**
 * A new container gets its address about two seconds after it answers. In that moment Chromium drops every request that
 * waits for a connection (ERR_NETWORK_CHANGED), and the page stays empty. Other systems than Linux have no such file.
 */
export async function untilNetworkIsCalm({ read = () => readFileSync('/proc/net/if_inet6', 'utf8'), pause = 100, tries = 100 } = {}) {
  for (let i = 0; i < tries; i++) {
    let addresses;
    try { addresses = read(); } catch { return true; }
    if (!networkIsChanging(addresses)) return true;
    await new Promise((r) => setTimeout(r, pause));
  }
  return false;
}

const stop = () => spawnSync('docker', ['rm', '--force', NAME], { stdio: 'ignore' });

async function up(command) {
  if (command === 'stop') return void stop();
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const reports = [];
  login({ key, address: `http://127.0.0.1:${PORTS.login}` }).listen(PORTS.login, '127.0.0.1');
  // The image reaches it over the network of Docker, so not only on 127.0.0.1
  const open = () => front({ '/garage/': garage() }, reports).listen(PORTS.front);

  if (command === 'dev') {
    open();
    const child = spawn(process.execPath, [join(root, 'node_modules/@angular/cli/bin/ng.js'), 'serve'], { cwd: root, stdio: 'inherit' });
    child.on('exit', (code) => process.exit(code ?? 1));
    return;
  }
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) throw new Error('Docker does not answer. Is it running?');
  if (!process.env.IMAGE_IS_BUILT) execFileSync('docker', ['build', '-t', IMAGE, '.'], { cwd: root, stdio: 'inherit' });
  stop();
  execFileSync('docker', ['run', '--detach', '--name', NAME, '--publish', `127.0.0.1:${PORTS.image}:8080`, '--add-host', 'host.docker.internal:host-gateway',
    '--read-only', '--tmpfs', '/tmp', '--cap-drop', 'ALL', '--volume', `${join(here, 'environment')}:/etc/web:ro`, IMAGE], { stdio: 'ignore' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stop(); process.exit(0); });
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORTS.image}/health`)).ok) break; } catch { /* starts */ }
    if (i === 60) {
      const { stderr } = spawnSync('docker', ['logs', NAME], { encoding: 'utf8' });
      stop();
      throw new Error(`The image does not start:\n${stderr}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!(await untilNetworkIsCalm())) console.error('The network still changes after 10 seconds: a browser may drop requests');
  open(); // last, because Playwright starts the browser as soon as this address answers
  console.log(`Ready: http://127.0.0.1:${PORTS.front}/app/`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command] = process.argv.slice(2);
  if (!['dev', 'image', 'stop'].includes(command)) {
    console.error('Use dev, image or stop');
    process.exit(2);
  }
  try { await up(command); } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
