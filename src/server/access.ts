import { auth, envCredentials } from '@/server/auth';

/**
 * Modulo ACCESSO — unica implementazione della regola "chi entra".
 *
 * Il sito è a due parti: pubbliche (home, catalogo, /auth) e private
 * (/hub, /media). Le private sono chiuse dalla SESSIONE better-auth:
 * l'utente accede da /auth con le credenziali del sito, poi il cookie parla.
 *
 * L'interface è una sola: `checkAuth(headers) → { authed, reason }`, pura
 * (non conosce HTTP). Sono gli adapter a tradurre il reason in risposta
 * (middleware → 500 solo se il sito è mal configurato, route media → 401,
 * guard dell'hub → redirect alla pubblica con `?to=`). `checkCredentials`
 * definisce in un unico posto cosa significa "credenziali corrette".
 */

export type AuthReason = 'session' | 'dev-open' | 'unconfigured' | 'none';

export interface AuthCheck {
  readonly authed: boolean;
  readonly reason: AuthReason;
}

export type CredentialCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: 'unconfigured' | 'bad-credentials' };

function openDevMode(): boolean {
  return envCredentials() === null && process.env['NODE_ENV'] === 'development';
}

/**
 * Verifica delle credenziali del sito: lo username è confrontato dopo trim,
 * la password esattamente.
 */
export function checkCredentials(user: string, pass: string): CredentialCheck {
  const credentials = envCredentials();
  if (credentials === null) return { ok: false, error: 'unconfigured' };
  if (user.trim() !== credentials.user || pass !== credentials.pass) {
    return { ok: false, error: 'bad-credentials' };
  }
  return { ok: true };
}

/**
 * Ordine di verifica:
 * 1. sessione better-auth (cookie) → `session`
 * 2. modalità sviluppo aperta (nessuna credenziale + dev) → `dev-open`
 * 3. altrimenti non autenticato (`none`, oppure `unconfigured` in produzione
 *    senza credenziali: la login non può aprire nessuna sessione).
 */
export async function checkAuth(headers: Headers): Promise<AuthCheck> {
  try {
    const session = await auth.api.getSession({ headers });
    if (session?.user) return { authed: true, reason: 'session' };
  } catch {
    // nessuna sessione valida: si prosegue con gli altri canali
  }

  if (openDevMode()) return { authed: true, reason: 'dev-open' };

  if (envCredentials() === null) {
    return {
      authed: false,
      reason: process.env['NODE_ENV'] === 'production' ? 'unconfigured' : 'none',
    };
  }

  return { authed: false, reason: 'none' };
}
