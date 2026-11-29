import { defineEventHandler, getRequestURL, sendRedirect, setResponseStatus, toWebRequest } from 'h3';
import { checkAuth } from '../access';

/**
 * Protezione SSR dell'area privata.
 *
 * Nitro esegue questo middleware prima del renderer Angular: per `/hub` e
 * `/hub/*` verifica la sessione e, se manca, redirige alla home con `?to=`.
 * Il guard Angular copre la navigazione client; questo copre il primo
 * caricamento e le richieste dirette.
 */
export default defineEventHandler(async (event) => {
  const url = getRequestURL(event);
  const path = url.pathname;

  if (path !== '/hub' && !path.startsWith('/hub/')) return;

  const check = await checkAuth(toWebRequest(event).headers);
  if (check.authed) return;

  if (check.reason === 'unconfigured') {
    setResponseStatus(event, 500);
    return 'Credenziali non configurate: imposta SITE_USER e SITE_PASS sul server.';
  }

  const target = `/?to=${encodeURIComponent(`${path}${url.search}`)}`;
  return sendRedirect(event, target, 302);
});
