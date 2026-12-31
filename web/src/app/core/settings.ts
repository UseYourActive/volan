import { InjectionToken } from '@angular/core';
import type { OidcMetadata } from 'oidc-client-ts';

/** What differs between environments. It comes from config.json at the start, so one image fits all of them. */
export interface Settings {
  signIn: {
    /** The address of the sign-in. Its other addresses are read from there, unless `metadata` names them. */
    authority: string;
    clientId: string;
    metadata?: Partial<OidcMetadata>;
  };
}

export const SETTINGS = new InjectionToken<Settings>('settings');

export async function loadSettings(): Promise<Settings> {
  const answer = await fetch('config.json', { cache: 'no-store' });
  if (!answer.ok) throw new Error(`config.json: ${answer.status}`);
  const settings = (await answer.json()) as Settings;
  if (!settings.signIn?.authority || !settings.signIn.clientId) throw new Error('config.json: signIn is not complete');
  return settings;
}
