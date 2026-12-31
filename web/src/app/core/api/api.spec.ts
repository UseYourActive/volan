import { TestBed } from '@angular/core/testing';
import { car, json, server, surroundings } from '../../../testing/server';
import { SignIn } from '../sign-in/sign-in';
import { answer, Api, ApiProblem } from './api';

describe('Api', () => {
  const signIn = { tokenForCall: () => Promise.resolve('secret'), expire: vi.fn() };
  const list = () => answer(TestBed.inject(Api).garage.GET('/garage/v1/cars', { params: { query: { size: 5 } } }));

  beforeEach(() => {
    signIn.expire.mockClear();
    TestBed.configureTestingModule({ providers: [surroundings, { provide: SignIn, useValue: signIn }] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the token and gives back the answer', async () => {
    const asked = server(json({ cars: [car()] }));
    expect((await list()).cars).toHaveLength(1);
    expect(asked[0]?.headers.get('Authorization')).toBe('Bearer secret');
    expect(asked[0]?.url).toBe(`${location.origin}/garage/v1/cars?size=5`);
  });

  it.each([
    [json({ code: 'CAR_NOT_FOUND', requestId: 'r1' }, 404), 'CAR_NOT_FOUND', 'r1'],
    [new Response('<html>Bad gateway', { status: 502, headers: { 'X-Request-Id': 'r2' } }), 'SYSTEM_UNAVAILABLE', 'r2'],
    [new Response('', { status: 418 }), 'UNKNOWN', ''],
    [new TypeError('Failed to fetch'), 'NO_CONNECTION', ''],
  ])('every failure has the same form: %#', async (reply, code, requestId) => {
    server(reply);
    const problem = await list().catch((e: unknown) => e);
    expect(problem).toBeInstanceOf(ApiProblem);
    expect(problem).toMatchObject({ code, requestId });
  });

  it('a token the server refuses ends the session', async () => {
    server(json({ code: 'NOT_SIGNED_IN' }, 401));
    await expect(list()).rejects.toThrow('NOT_SIGNED_IN');
    expect(signIn.expire).toHaveBeenCalledOnce();
  });

  it('a call that nobody waits for any more is no problem of the connection', async () => {
    const leaving = new AbortController();
    leaving.abort();
    server(new DOMException('gone', 'AbortError'));
    const call = TestBed.inject(Api).garage.GET('/garage/v1/cars', { signal: leaving.signal });
    await expect(answer(call)).rejects.not.toBeInstanceOf(ApiProblem);
  });
});
