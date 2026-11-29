import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { BRAND } from '@/shared/brand';

/**
 * Sessione better-auth del sito.
 *
 * L'account è uno solo e deriva dalle credenziali `SITE_USER` / `SITE_PASS`:
 * la prima volta che l'utente corretto effettua il login, l'account viene
 * creato (vedi `src/server/routes/api/login.ts`). Da lì in poi la sessione
 * viaggia via cookie per 30 giorni, senza ripetere il login.
 *
 * L'adapter in memoria perde le sessioni al riavvio del processo: è lo
 * stesso comportamento di AppleCore ed è accettato per un sito personale.
 */

export interface EnvCredentials {
  readonly user: string;
  readonly pass: string;
}

/** Credenziali del sito, lette a ogni chiamata (stubbabili nei test). */
export function envCredentials(): EnvCredentials | null {
  const user = process.env['SITE_USER'];
  const pass = process.env['SITE_PASS'];
  return user !== undefined && user !== '' && pass !== undefined && pass !== ''
    ? { user, pass }
    : null;
}

/** Email sintetica dell'unico account better-auth. */
export function emailForUser(user: string): string {
  return `${user.trim().toLowerCase()}@${BRAND.emailDomain}`;
}

function env(name: string): string | null {
  return process.env[name] ?? null;
}

/**
 * Segreto di firma dei cookie: `BETTER_AUTH_SECRET`, poi `SESSION_SECRET`,
 * infine le credenziali del sito. In sviluppo senza nulla si usa un valore
 * fittizio, così l'import del modulo non esplode mai.
 */
export function sessionSecret(): string | null {
  const explicit = env('BETTER_AUTH_SECRET') ?? env('SESSION_SECRET');
  if (explicit !== null && explicit !== '') return explicit;
  const credentials = envCredentials();
  return credentials === null ? null : `${credentials.user}:${credentials.pass}`;
}

const memoryDb: Record<string, unknown[]> = {
  user: [],
  account: [],
  session: [],
  verification: [],
};

export const auth = betterAuth({
  secret: sessionSecret() ?? 'insecure-dev-secret',
  database: memoryAdapter(memoryDb),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 4,
    autoSignIn: true,
  },
  session: {
    expiresIn: 30 * 24 * 60 * 60,
    cookieCache: {
      enabled: true,
      maxAge: 30 * 24 * 60 * 60,
    },
  },
});
