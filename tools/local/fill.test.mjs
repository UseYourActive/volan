import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { fill } from '../../services/garage/localdeployment/fill.mjs';

const car = (key, owner, more = {}) => ({ key, owner, name: `Car ${key}`, plate: null, make: null, model: null, year: null, fuel: null, ...more });

/** A service that writes down what it is sent. */
async function service(t, status = 201) {
  const seen = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    seen.push({ call: `${request.method} ${request.url}`, user: request.headers.authorization, key: request.headers['idempotency-key'], body: JSON.parse(body) });
    response.writeHead(status).end('{}');
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  return { seen, options: { baseUrl: `http://127.0.0.1:${server.address().port}`, token: (user) => user, atOnce: 1 } };
}

test('every car is added by its owner, and the one with the most is called anna', async (t) => {
  const { seen, options } = await service(t);
  const full = { plate: 'XX1234XX', make: 'Toyota', model: 'Corolla', year: 2015, fuel: 'DIESEL' };
  assert.equal(await fill([car('a', 'member-1'), car('b', 'member-2', full), car('c', 'member-2')], options), '3 cars');
  assert.deepEqual(seen, [
    { call: 'POST /garage/v1/cars', user: 'Bearer member-1', key: 'a', body: { name: 'Car a' } },
    { call: 'POST /garage/v1/cars', user: 'Bearer anna', key: 'b', body: { name: 'Car b', ...full } },
    { call: 'POST /garage/v1/cars', user: 'Bearer anna', key: 'c', body: { name: 'Car c' } },
  ]);
});

test('a car that is refused stops the filling and says why', async (t) => {
  const { options } = await service(t, 400);
  await assert.rejects(fill([car('a', 'member-1')], options), /A car was refused: 400/);
});
