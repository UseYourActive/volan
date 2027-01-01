import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { after, before, test } from 'node:test';
import { login } from '../../localdeployment/stand-ins/login.mjs';

const APP = 'com.volan.app:/signed-in';
const PAGE = 'http://127.0.0.1:4200/app/signed-in';
const REFUSED = ['com.volan.app.evil:/signed-in', 'com.volan.app://example.com/signed-in', 'https://example.com', 'com.volan.app:/signed-in/more', 'com.volan.app:/signed-in?a=b'];
const VERIFIER = 'a-made-up-value-that-only-the-app-knows-0123456789';
const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });

let server;
let address;
let time = 1_800_000_000;
before(async () => {
  server = login({ key, address: 'http://127.0.0.1', now: () => time });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  address = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url'));
const get = (path, ask, headers = {}) => fetch(`${address}${path}?${new URLSearchParams(ask)}`, { redirect: 'manual', headers });

const authorize = (ask = {}) =>
  get('/authorize', {
    response_type: 'code', client_id: 'volan-app', redirect_uri: APP, scope: 'openid profile offline_access', state: 'made-up', person: 'anna',
    code_challenge: createHash('sha256').update(VERIFIER).digest('base64url'), code_challenge_method: 'S256', ...ask,
  });

async function token(ask) {
  const answer = await fetch(`${address}/token`, { method: 'POST', body: new URLSearchParams({ client_id: 'volan-app', ...ask }) });
  return { status: answer.status, body: await answer.json() };
}

const codeOf = (answer) => new URL(answer.headers.get('location')).searchParams.get('code');
const redeem = (code, ask = {}) => token({ grant_type: 'authorization_code', code, code_verifier: VERIFIER, redirect_uri: APP, ...ask });
const refresh = (refreshToken, ask = {}) => token({ grant_type: 'refresh_token', refresh_token: refreshToken, ...ask });
const signIn = async (ask) => (await redeem(codeOf(await authorize(ask)))).body;

async function revoke(refreshToken, ask = {}) {
  const answer = await fetch(`${address}/revoke`, { method: 'POST', body: new URLSearchParams({ client_id: 'volan-app', token: refreshToken, ...ask }) });
  return { status: answer.status, text: await answer.text() };
}

function assertRefused({ status, body }) {
  assert.equal(status, 400);
  assert.deepEqual(body, { error: 'invalid_grant' });
}

test('the app and a page of this computer get their code', async () => {
  for (const back of [APP, 'com.volan.app.test:/signed-in', 'com.volan.app.shrunk:/signed-in', PAGE]) {
    const answer = await authorize({ redirect_uri: back });
    assert.equal(answer.status, 302);
    assert.equal(answer.headers.get('location'), `${back}?code=${codeOf(answer)}&state=made-up`);
    assert.equal((await redeem(codeOf(answer), { redirect_uri: back })).status, 200);
  }
});

const linksOf = (html) => [...html.matchAll(/<a href="([^"]*)">/g)].map(([, link]) => link.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code)));

test('the page to choose a person has nothing from the address, and its links sign in with what was asked', async () => {
  const strange = 'strange"><script>alert(1)</script>';
  const answer = await authorize({ person: strange, state: strange, scope: strange, nonce: strange, [strange]: strange });
  const html = await answer.text();
  assert.equal(answer.status, 200);
  assert.doesNotMatch(html, /strange|script/);
  const links = linksOf(html);
  assert.equal(links.length, 4);
  for (const [at, person] of [[0, 'anna'], [1, 'ben'], [1, 'ben']]) { // going back and choosing again works too
    const chosen = await fetch(`${address}${links[at]}`, { redirect: 'manual' });
    assert.equal(chosen.status, 302);
    assert.equal(new URL(chosen.headers.get('location')).searchParams.get('state'), strange);
    const { status, body } = await redeem(codeOf(chosen));
    assert.equal(status, 200);
    assert.equal(claims(body.access_token).sub, person);
    assert.equal(claims(body.id_token).nonce, strange);
  }
});

test('a link to choose a person that is not known any more gives no code', async () => {
  const answer = await get('/authorize', { asked: 'strange', person: 'anna' });
  assert.equal(answer.status, 400);
  assert.equal(answer.headers.get('location'), null);
  assert.doesNotMatch(await answer.text(), /strange/);
});

test('nobody is sent to any other address with a code', async () => {
  for (const back of REFUSED) {
    const answer = await authorize({ redirect_uri: back });
    assert.equal(answer.status, 400, back);
    assert.equal(answer.headers.get('location'), null);
  }
});

test('signing out leads back to the app, with its state, and to no other address', async () => {
  for (const back of [APP, 'com.volan.app.test:/signed-in', 'com.volan.app.shrunk:/signed-in', PAGE]) {
    assert.equal((await get('/sign-out', { post_logout_redirect_uri: back })).headers.get('location'), back);
    assert.equal((await get('/sign-out', { post_logout_redirect_uri: back, state: 'x' })).headers.get('location'), `${back}?state=x`);
  }
  for (const back of REFUSED) {
    const answer = await get('/sign-out', { post_logout_redirect_uri: back });
    assert.equal(answer.status, 200, back);
    assert.equal(answer.headers.get('location'), null);
    assert.match(answer.headers.get('set-cookie'), /person=; Max-Age=0/);
  }
});

test('a refresh token gives a new pair for the same person', async () => {
  const first = await signIn();
  time += 7200; // the first access token is over
  const { status, body } = await refresh(first.refresh_token);
  assert.equal(status, 200);
  assert.equal(claims(body.access_token).sub, 'anna');
  assert.equal(claims(body.access_token).sub, claims(first.access_token).sub);
  assert.equal(claims(body.access_token).exp, time + 3600);
  assert.notEqual(body.refresh_token, first.refresh_token);
  const again = await refresh(body.refresh_token);
  assert.equal(again.status, 200);
  assert.notEqual(again.body.access_token, body.access_token, 'also within the same second');
});

test('a refresh token used a second time ends its session, and only that one', async () => {
  const other = await signIn();
  const first = await signIn();
  const { body: newest } = await refresh(first.refresh_token);
  assertRefused(await refresh(first.refresh_token));
  assertRefused(await refresh(newest.refresh_token));
  assert.equal((await refresh(other.refresh_token)).status, 200);
});

test('a refresh token that is unknown, missing or of another client is refused', async () => {
  const { refresh_token: mine } = await signIn();
  assertRefused(await refresh('made-up'));
  assertRefused(await token({ grant_type: 'refresh_token' }));
  assertRefused(await refresh(mine, { client_id: 'another' }));
  assert.equal((await refresh(mine)).status, 200);
});

test('after signing out with the ID token the session is over, and only that one', async () => {
  const other = await signIn();
  const mine = await signIn();
  const { body: newest } = await refresh(mine.refresh_token);
  await get('/sign-out', { id_token_hint: newest.id_token, post_logout_redirect_uri: APP });
  assertRefused(await refresh(newest.refresh_token));
  assert.equal((await refresh(other.refresh_token)).status, 200);
});

test('after signing out without an ID token the sessions of the person of this browser are over', async () => {
  const anna = await signIn();
  const ben = await signIn({ person: 'ben' });
  await get('/sign-out', { post_logout_redirect_uri: APP }, { cookie: 'person=anna' });
  assertRefused(await refresh(anna.refresh_token));
  assert.equal((await refresh(ben.refresh_token)).status, 200);
});

test('an ID token that this sign-in did not sign ends nothing', async () => {
  const mine = await signIn();
  const [head, body] = mine.id_token.split('.');
  for (const hint of ['nonsense', `${head}.${body}.`, `${head}.${body}.AAAA`]) assert.equal((await get('/sign-out', { id_token_hint: hint })).status, 200);
  assert.equal((await refresh(mine.refresh_token)).status, 200);
});

test('a refresh token that is given back ends its session, also a used one, and no other session of the person', async () => {
  const other = await signIn();
  for (const which of ['newest', 'used']) {
    const first = await signIn();
    const { body: next } = await refresh(first.refresh_token);
    const given = which === 'newest' ? next : first;
    assert.deepEqual(await revoke(given.refresh_token), { status: 200, text: '' }, which);
    assertRefused(await refresh(next.refresh_token));
    assert.deepEqual(await revoke(given.refresh_token), { status: 200, text: '{"error":"invalid_token"}' }, `${which}, a second time`);
  }
  assert.equal((await refresh(other.refresh_token)).status, 200);
});

test('giving back an unknown token answers 200, one of another client 400, and neither ends anything', async () => {
  const { refresh_token: mine } = await signIn();
  assert.deepEqual(await revoke('made-up'), { status: 200, text: '{"error":"invalid_token"}' });
  assert.equal((await revoke(mine, { client_id: 'another' })).status, 400);
  assert.equal((await refresh(mine)).status, 200);
});

test('without offline_access there is a refresh token too, and the ID token says exactly this', async () => {
  for (const scope of ['openid profile', 'openid profile offline_access']) {
    const body = await signIn({ scope });
    assert.deepEqual(Object.keys(body).sort(), ['access_token', 'expires_in', 'id_token', 'refresh_token', 'scope', 'token_type']);
    assert.deepEqual(Object.keys(claims(body.id_token)).sort(), ['aud', 'email', 'email_verified', 'exp', 'family_name', 'given_name', 'iat', 'iss', 'name', 'sid', 'sub']);
  }
});

test('a refresh token without offline_access works once, and a second use ends the session', async () => {
  const first = await signIn({ scope: 'openid profile' });
  time += 7200;
  const { status, body: newest } = await refresh(first.refresh_token);
  assert.equal(status, 200);
  assert.equal(claims(newest.access_token).sub, 'anna');
  assert.equal(claims(newest.access_token).exp, time + 3600);
  assertRefused(await refresh(first.refresh_token));
  assertRefused(await refresh(newest.refresh_token));
});

test('a refresh token without offline_access is over after signing out', async () => {
  const mine = await signIn({ scope: 'openid profile' });
  await get('/sign-out', { id_token_hint: mine.id_token, post_logout_redirect_uri: PAGE });
  assertRefused(await refresh(mine.refresh_token));
});

test('a code works once, for a minute, and only with its PKCE value and address', async () => {
  const code = codeOf(await authorize());
  assert.equal((await redeem(code)).status, 200);
  assertRefused(await redeem(code));
  assertRefused(await redeem(codeOf(await authorize()), { code_verifier: 'another' }));
  assertRefused(await redeem(codeOf(await authorize()), { code_verifier: '' }));
  assertRefused(await redeem(codeOf(await authorize()), { redirect_uri: PAGE }));
  const late = codeOf(await authorize());
  time += 61;
  assertRefused(await redeem(late));
  assert.equal((await authorize({ code_challenge_method: 'plain' })).status, 400);
});

test('its settings name what it can do', async () => {
  const settings = await (await fetch(`${address}/.well-known/openid-configuration`)).json();
  assert.deepEqual(settings.grant_types_supported, ['authorization_code', 'refresh_token']);
  assert.ok(settings.scopes_supported.includes('offline_access'));
  assert.equal(settings.end_session_endpoint, 'http://127.0.0.1/sign-out');
  assert.equal(settings.revocation_endpoint, 'http://127.0.0.1/revoke');
});
