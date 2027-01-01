// The service on this computer.
//   node localdeployment/local.mjs up              builds the images and starts everything (after: mvn package)
//   node localdeployment/local.mjs token anna      a token for a member; another role can stand behind the name
//   node localdeployment/local.mjs fill cars.jsonl     made-up cars of the generator, see fill.mjs
//   node localdeployment/local.mjs down            stops everything and removes its data
import { execFileSync, spawnSync } from 'node:child_process';
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fill } from './fill.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const KEY = join(here, '.local', 'private-key.pem');
const ACCOUNT = '000000000000';
const REGION = 'eu-central-1';
const QUEUES = ['garage-events-seen'];
const TOPIC = `arn:aws:sns:${REGION}:${ACCOUNT}:garage-events.fifo`;

const compose = (...args) => execFileSync('docker', ['compose', '-f', join(here, 'compose.yaml'), ...args], { stdio: 'inherit' });

/** A key of this computer only. It is made once, never leaves the folder .local and is not in Git. */
function makeKey() {
  mkdirSync(join(here, '.local', 'keys'), { recursive: true });
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  try {
    // Writes only when there is none, in one step
    writeFileSync(KEY, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') return;
    throw error;
  }
  const jwk = createPublicKey(privateKey).export({ format: 'jwk' });
  writeFileSync(join(here, '.local', 'keys', 'keys.json'), JSON.stringify({ keys: [{ ...jwk, kid: 'local', use: 'sig', alg: 'RS256' }] }));
}

/** Whoever is here is invited, so everybody is a member. */
export function token(user, role = 'member', now = Math.floor(Date.now() / 1000)) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const text = `${part({ alg: 'RS256', typ: 'JWT', kid: 'local' })}.${part({
    iss: 'https://local-identity', aud: 'volan', sub: user, preferred_username: user,
    iat: now, exp: now + 3600, realm_access: { roles: [role] },
  })}`;
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), createPrivateKey(readFileSync(KEY))).toString('base64url')}`;
}

/** The local AWS does not check signatures, so a call is only a form. */
async function aws(service, action, values = {}) {
  const port = process.env.AWS_LOCAL_PORT ?? 4566;
  // Not AbortSignal.timeout: its timer lets Node end in the middle when the port drops the first call.
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(new Error(`${action}: no answer within 5 s`)), 5000);
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      method: 'POST',
      headers: { Authorization: `AWS4-HMAC-SHA256 Credential=local/20260101/${REGION}/${service}/aws4_request, SignedHeaders=host, Signature=0` },
      body: new URLSearchParams({ Action: action, Version: service === 'sns' ? '2010-03-31' : '2012-11-05', ...values }),
      signal: patience.signal,
    });
    if (!response.ok) throw new Error(`${action}: ${response.status} ${await response.text()}`);
  } finally {
    clearTimeout(timer);
  }
}

const attributes = (all) => Object.fromEntries(Object.entries(all).flatMap(([name, value], i) => [
  [`Attribute.${i + 1}.Name`, name], [`Attribute.${i + 1}.Value`, value],
]));

/** The topic of this service, and a queue with its dead letter queue where tests see our events. */
async function makeQueues() {
  for (let i = 0; ; i++) {
    try { await aws('sqs', 'ListQueues'); break; } catch (error) {
      if (i === 60) throw error;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  for (const name of QUEUES) {
    await aws('sqs', 'CreateQueue', { QueueName: `${name}-dlq.fifo`, ...attributes({ FifoQueue: 'true' }) });
    await aws('sqs', 'CreateQueue', { QueueName: `${name}.fifo`, ...attributes({
      FifoQueue: 'true', VisibilityTimeout: '5',
      RedrivePolicy: JSON.stringify({ deadLetterTargetArn: `arn:aws:sqs:${REGION}:${ACCOUNT}:${name}-dlq.fifo`, maxReceiveCount: '3' }),
    }) });
  }
  await aws('sns', 'CreateTopic', { Name: 'garage-events.fifo', 'Attributes.entry.1.key': 'FifoTopic', 'Attributes.entry.1.value': 'true' });
  await aws('sns', 'Subscribe', {
    TopicArn: TOPIC, Protocol: 'sqs', Endpoint: `arn:aws:sqs:${REGION}:${ACCOUNT}:garage-events-seen.fifo`,
    'Attributes.entry.1.key': 'RawMessageDelivery', 'Attributes.entry.1.value': 'true',
  });
}

async function up() {
  if (!existsSync(join(here, '..', 'app', 'target', 'quarkus-app', 'quarkus-run.jar'))) throw new Error('Build the service first: mvn package');
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) throw new Error('Docker does not answer. Is it running?');
  makeKey();
  mkdirSync(join(here, '.local', 'firebase'), { recursive: true }); // otherwise Docker makes it, for root
  compose('up', '--detach', '--build', 'postgres', 'aws', 'others');
  await makeQueues();
  compose('up', '--detach', '--build', '--wait', 'app');
  console.log(`\nReady: http://127.0.0.1:${process.env.APP_LOCAL_PORT ?? 8080}/garage/v1/cars\nA token: node localdeployment/local.mjs token anna`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  const fillFrom = async () => console.log(await fill(readFileSync(args[0], 'utf8').trim().split('\n').map((l) => JSON.parse(l)), { baseUrl: `http://127.0.0.1:${process.env.APP_LOCAL_PORT ?? 8080}`, token }));
  const commands = { up, fill: fillFrom, token: () => console.log(token(...args)), down: () => compose('down', '--volumes') };
  if (!commands[command]) {
    console.error(`Use one of: ${Object.keys(commands).join(', ')}`);
    process.exit(2);
  }
  try { await commands[command](); } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
