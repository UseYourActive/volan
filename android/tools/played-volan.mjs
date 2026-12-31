// Plays a Volan for the app on an emulator: what the server says about its sign-in, a person without cars, and the sign-in without passwords
// (web/localdeployment/stand-ins/login.mjs). It uses the ports of the project on the laptop, so do not run both.
// Usage, in android/: node tools/played-volan.mjs     then `adb reverse` for both ports (docs/how-to/try-the-app-with-the-laptop.md)
import { generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { login } from '../../web/localdeployment/stand-ins/login.mjs';

/** Of the server and of its sign-in, as the phone sees them and as they are on the laptop. */
export const PORTS = [8000, 8004];
const [volan, signIn] = PORTS.map((port) => `http://127.0.0.1:${port}`);

/**
 * @param {number[]} ports on the computer; 0 takes a free one
 * @returns {Promise<{ ports: number[], stop: () => Promise<void> }>}
 */
export async function play(ports = PORTS) {
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
  const settings = JSON.stringify({ signIn: { authority: signIn, clientId: 'web' } });
  // A person without a car: enough for the app to read, to keep, and to say so
  const answers = { '/app/config.json': settings, '/garage/v1/cars': '{"cars":[]}', '/garage/v1/deadlines': '{"papers":[],"cars":[]}' };
  const servers = [
    createServer((request, answer) => {
      const path = request.url.split('?')[0];
      if (!Object.hasOwn(answers, path)) return void answer.writeHead(404).end();
      answer.writeHead(200, { 'content-type': 'application/json' }).end(answers[path]);
    }),
    login({ key, address: signIn }),
  ];
  const stop = async () => {
    for (const server of servers) {
      server.closeAllConnections();
      await new Promise((done) => { server.close(done); });
    }
  };
  try {
    for (const [i, server] of servers.entries()) await new Promise((done, failed) => { server.once('error', failed).listen(ports[i], '127.0.0.1', done); });
  } catch (error) {
    await stop();
    throw error;
  }
  return { ports: servers.map((server) => server.address().port), stop };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await play();
  console.log(`A played Volan: ${volan}, its sign-in: ${signIn}`);
}
