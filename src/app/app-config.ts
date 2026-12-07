import { InjectionToken } from '@angular/core';

/** The runtime configuration of `config.json`, checked, with the defaults of the optional keys filled in. */
export interface AppConfig {
  oauthIssuer: string;
  oauthClientId: string;
  guestLogin: boolean;
  oauthRedirectUri: string;
  oauthShowDebugInformation: boolean;
}

/** The app's configuration, read before the app starts (see `startApp`). */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

/**
 * Reads `config.json` next to `index.html` (relative to the base href) with the browser's `fetch`, so that no
 * HTTP interceptor (which would need the configuration itself) is involved. Resolves with `null` when the file
 * is missing or invalid; there are no fallback values.
 */
export async function loadAppConfig(): Promise<AppConfig | null> {
  let content: unknown;
  try {
    const response = await fetch('config.json');
    if (!response.ok) {
      console.error(`config.json could not be read: HTTP ${response.status}`);
      return null;
    }
    content = await response.json();
  } catch (error) {
    console.error('config.json could not be read: ' + String(error));
    return null;
  }
  const config = parseAppConfig(content);
  if (config === null) {
    console.error('config.json is invalid: ' + JSON.stringify(content));
  }
  return config;
}

/** Checks the parsed content of `config.json`; `null` if a required key is missing or a key has the wrong type. */
export function parseAppConfig(content: unknown): AppConfig | null {
  if (typeof content !== 'object' || content === null || Array.isArray(content)) {
    return null;
  }
  const values = content as { [key: string]: unknown };
  const { oauthIssuer, oauthClientId, guestLogin, oauthRedirectUri, oauthShowDebugInformation } = values;
  const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value !== '';
  if (!isNonEmptyString(oauthIssuer) || !isNonEmptyString(oauthClientId) || typeof guestLogin !== 'boolean') {
    return null;
  }
  const redirectUri = oauthRedirectUri === undefined ? window.location.origin : oauthRedirectUri;
  const showDebugInformation = oauthShowDebugInformation === undefined ? false : oauthShowDebugInformation;
  if (typeof redirectUri !== 'string' || typeof showDebugInformation !== 'boolean') {
    return null;
  }
  return {
    oauthIssuer,
    oauthClientId,
    guestLogin,
    oauthRedirectUri: redirectUri,
    oauthShowDebugInformation: showDebugInformation,
  };
}
