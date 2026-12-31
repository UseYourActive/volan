import { InjectionToken } from '@angular/core';
import type { OidcMetadata } from 'oidc-client-ts';

/** Ways to sign in that the sign-in itself can lead to. Each has the text of its button in `core/texts`. */
const PROVIDERS = ['google'] as const;
export type Provider = (typeof PROVIDERS)[number];

/** What differs between environments. It comes from config.json at the start, so one image fits all of them. */
export interface Settings {
  signIn: {
    /** The address of the sign-in. Its other addresses are read from there, unless `metadata` names them. */
    authority: string;
    clientId: string;
    metadata?: Partial<OidcMetadata>;
    /** Leads straight there, without the page of the sign-in in between. Without it the sign-in asks by itself. */
    provider?: Provider;
  };
}

export const SETTINGS = new InjectionToken<Settings>('settings');

export async function loadSettings(): Promise<Settings> {
  const answer = await fetch('config.json', { cache: 'no-store' });
  if (!answer.ok) throw new Error(`config.json: ${answer.status}`);
  const settings = (await answer.json()) as Settings;
  if (!settings.signIn?.authority || !settings.signIn.clientId) throw new Error('config.json: signIn is not complete');
  const { provider } = settings.signIn;
  if (provider !== undefined && !PROVIDERS.includes(provider))
    throw new Error('config.json: signIn.provider is not known');
  return settings;
}
