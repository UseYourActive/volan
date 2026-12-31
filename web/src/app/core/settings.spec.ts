import { loadSettings } from './settings';

describe('loadSettings', () => {
  const answers = (body: unknown, status = 200) =>
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(JSON.stringify(body), { status })));
  afterEach(() => vi.unstubAllGlobals());

  it('reads the settings of the environment', async () => {
    answers({ signIn: { authority: 'https://login', clientId: 'web' } });
    expect((await loadSettings()).signIn.clientId).toBe('web');
  });

  it('reads the provider, which may be missing', async () => {
    const signIn = { authority: 'https://login', clientId: 'web' };
    answers({ signIn });
    expect((await loadSettings()).signIn.provider).toBeUndefined();
    answers({ signIn: { ...signIn, provider: 'google' } });
    expect((await loadSettings()).signIn.provider).toBe('google');
  });

  it('a provider that nobody knows stops the start', async () => {
    answers({ signIn: { authority: 'https://login', clientId: 'web', provider: 'Google' } });
    await expect(loadSettings()).rejects.toThrow('signIn.provider is not known');
  });

  it('a missing value stops the start, not the first click', async () => {
    answers({ signIn: { authority: 'https://login' } });
    await expect(loadSettings()).rejects.toThrow('signIn is not complete');
    answers({}, 404);
    await expect(loadSettings()).rejects.toThrow('404');
  });
});
