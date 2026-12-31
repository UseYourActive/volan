import { loadSettings } from './settings';

describe('loadSettings', () => {
  const answers = (body: unknown, status = 200) =>
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(JSON.stringify(body), { status })));
  afterEach(() => vi.unstubAllGlobals());

  it('reads the settings of the environment', async () => {
    answers({ signIn: { authority: 'https://login', clientId: 'web' } });
    expect((await loadSettings()).signIn.clientId).toBe('web');
  });

  it('a missing value stops the start, not the first click', async () => {
    answers({ signIn: { authority: 'https://login' } });
    await expect(loadSettings()).rejects.toThrow('signIn is not complete');
    answers({}, 404);
    await expect(loadSettings()).rejects.toThrow('404');
  });
});
