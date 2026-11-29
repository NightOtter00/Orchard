import { appendResponseHeader, defineEventHandler, toWebRequest } from 'h3';
import { auth } from '../../auth';

/**
 * Logout: chiude la sessione better-auth e inoltra i cookie di pulizia.
 * Anche senza sessione valida la risposta è `{ ok: true }`: il client deve
 * poter sempre tornare allo stato non autenticato.
 */
export default defineEventHandler(async (event) => {
  try {
    const result = await auth.api.signOut({
      headers: toWebRequest(event).headers,
      returnHeaders: true,
    });
    for (const cookie of result.headers.getSetCookie()) {
      appendResponseHeader(event, 'set-cookie', cookie);
    }
  } catch {
    // nessuna sessione da chiudere
  }
  return { ok: true };
});
