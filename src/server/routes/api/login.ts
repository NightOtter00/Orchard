import { appendResponseHeader, defineEventHandler, readBody, setResponseStatus } from 'h3';
import type { H3Event } from 'h3';
import { auth, emailForUser, envCredentials } from '../../auth';
import { checkCredentials } from '../../access';

/**
 * Login con le credenziali del sito.
 *
 * La verifica sta nel modulo Accesso (`checkCredentials`); qui resta solo
 * l'apertura della sessione: la prima volta crea l'account better-auth, poi
 * apre la sessione (cookie 30 giorni). I `Set-Cookie` di better-auth vengono
 * copiati sulla risposta h3.
 */

interface LoginBody {
  readonly user?: unknown;
  readonly password?: unknown;
}

function forwardCookies(event: H3Event, headers: Headers): void {
  for (const cookie of headers.getSetCookie()) {
    appendResponseHeader(event, 'set-cookie', cookie);
  }
}

export default defineEventHandler(async (event) => {
  const body = await readBody<LoginBody | null>(event).catch(() => null);
  const user = typeof body?.user === 'string' ? body.user : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  const check = checkCredentials(user, password);
  if (!check.ok) {
    setResponseStatus(event, check.error === 'unconfigured' ? 500 : 401);
    return { ok: false, error: check.error };
  }

  const credentials = envCredentials();
  if (credentials === null) {
    // Impossibile per checkCredentials.ok === true, ma il tipo va ristretto.
    setResponseStatus(event, 500);
    return { ok: false, error: 'unconfigured' };
  }

  const email = emailForUser(credentials.user);
  let sessionHeaders: Headers | null = null;

  try {
    const created = await auth.api.signUpEmail({
      body: { name: credentials.user, email, password },
      returnHeaders: true,
    });
    sessionHeaders = created.headers;
  } catch {
    // account già esistente: si prosegue con il signIn
  }

  if (sessionHeaders === null) {
    try {
      const signedIn = await auth.api.signInEmail({
        body: { email, password, rememberMe: true },
        returnHeaders: true,
      });
      sessionHeaders = signedIn.headers;
    } catch {
      setResponseStatus(event, 401);
      return { ok: false, error: 'bad-credentials' };
    }
  }

  forwardCookies(event, sessionHeaders);
  return { ok: true };
});
