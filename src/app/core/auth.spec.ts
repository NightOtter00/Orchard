import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAuth, checkCredentials } from '@/server/access';
import { auth, emailForUser, envCredentials, sessionSecret } from '@/server/auth';

/**
 * Test del modulo ACCESSO e delle credenziali.
 *
 * Le regole sono pure (`checkCredentials`) o quasi (`checkAuth` con sessione
 * better-auth in memoria). Le variabili d'ambiente vengono stubbate per ogni
 * test e ripristinate alla fine.
 */

const CREDENTIALS = { user: 'orso', pass: 'miele' } as const;

function stubCredentials(): void {
  vi.stubEnv('SITE_USER', CREDENTIALS.user);
  vi.stubEnv('SITE_PASS', CREDENTIALS.pass);
}

function clearCredentials(): void {
  vi.stubEnv('SITE_USER', '');
  vi.stubEnv('SITE_PASS', '');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('envCredentials', () => {
  it('legge le credenziali complete', () => {
    stubCredentials();
    expect(envCredentials()).toEqual(CREDENTIALS);
  });

  it('una variabile mancante o vuota rende il sito non configurato', () => {
    vi.stubEnv('SITE_USER', 'orso');
    vi.stubEnv('SITE_PASS', '');
    expect(envCredentials()).toBeNull();
  });
});

describe('emailForUser', () => {
  it('normalizza lo username in una email sintetica', () => {
    expect(emailForUser('  Orso ')).toBe('orso@orchard.local');
  });
});

describe('sessionSecret', () => {
  it('preferisce BETTER_AUTH_SECRET, poi SESSION_SECRET', () => {
    stubCredentials();
    vi.stubEnv('BETTER_AUTH_SECRET', 'esplicito');
    expect(sessionSecret()).toBe('esplicito');

    vi.stubEnv('BETTER_AUTH_SECRET', '');
    vi.stubEnv('SESSION_SECRET', 'secondario');
    expect(sessionSecret()).toBe('secondario');
  });

  it('senza segreti espliciti ricade sulle credenziali del sito', () => {
    stubCredentials();
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    vi.stubEnv('SESSION_SECRET', '');
    expect(sessionSecret()).toBe(`${CREDENTIALS.user}:${CREDENTIALS.pass}`);
  });

  it('senza nulla restituisce null', () => {
    clearCredentials();
    vi.stubEnv('BETTER_AUTH_SECRET', '');
    vi.stubEnv('SESSION_SECRET', '');
    expect(sessionSecret()).toBeNull();
  });
});

describe('checkCredentials', () => {
  it('accetta utente (con spazi) e password esatti', () => {
    stubCredentials();
    expect(checkCredentials(' orso ', 'miele')).toEqual({ ok: true });
  });

  it('rifiuta la password sbagliata', () => {
    stubCredentials();
    expect(checkCredentials('orso', 'acqua')).toEqual({
      ok: false,
      error: 'bad-credentials',
    });
  });

  it('rifiuta uno username diverso', () => {
    stubCredentials();
    expect(checkCredentials('volpe', 'miele')).toEqual({
      ok: false,
      error: 'bad-credentials',
    });
  });

  it('senza credenziali configurate segnala unconfigured', () => {
    clearCredentials();
    expect(checkCredentials('orso', 'miele')).toEqual({
      ok: false,
      error: 'unconfigured',
    });
  });
});

describe('checkAuth', () => {
  it('senza sessione e con credenziali configurate → none', async () => {
    stubCredentials();
    vi.stubEnv('NODE_ENV', 'test');

    expect(await checkAuth(new Headers())).toEqual({ authed: false, reason: 'none' });
  });

  it('in sviluppo senza credenziali → dev-open', async () => {
    clearCredentials();
    vi.stubEnv('NODE_ENV', 'development');

    expect(await checkAuth(new Headers())).toEqual({ authed: true, reason: 'dev-open' });
  });

  it('in produzione senza credenziali → unconfigured', async () => {
    clearCredentials();
    vi.stubEnv('NODE_ENV', 'production');

    expect(await checkAuth(new Headers())).toEqual({
      authed: false,
      reason: 'unconfigured',
    });
  });

  it('con una sessione better-auth valida → session', async () => {
    stubCredentials();
    vi.stubEnv('NODE_ENV', 'test');

    const email = emailForUser(CREDENTIALS.user);
    const result = await auth.api.signUpEmail({
      body: { name: CREDENTIALS.user, email, password: CREDENTIALS.pass },
      returnHeaders: true,
    });

    const headers = new Headers();
    for (const cookie of result.headers.getSetCookie()) {
      headers.append('cookie', cookie.split(';')[0] ?? '');
    }

    expect(await checkAuth(headers)).toEqual({ authed: true, reason: 'session' });
  });
});
