import { defineEventHandler, getRequestURL, sendWebResponse, toWebRequest } from 'h3';
import { checkAuth } from '../../access';
import { decodeMediaPath, serveMedia } from '../../media';

/**
 * Route media protetta: si autodifende con `checkAuth` (sessione better-auth
 * o dev aperto in sviluppo). Il browser manda i cookie di sessione da solo.
 *
 * Il percorso viene letto dall'URL invece che dai params del router: la
 * catch-all di Nitro può consegnare stringa o array a seconda della versione,
 * mentre l'URL è sempre la fonte di verità.
 */
export default defineEventHandler(async (event) => {
  const request = toWebRequest(event);

  const check = await checkAuth(request.headers);
  if (!check.authed) {
    if (check.reason === 'unconfigured') {
      return new Response(
        'Credenziali non configurate: imposta SITE_USER e SITE_PASS sul server.',
        { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } },
      );
    }
    return new Response('Accesso riservato: apri una sessione da /auth.', {
      status: 401,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const pathname = getRequestURL(event).pathname;
  const relPath = decodeMediaPath(pathname.replace(/^\/media\/?/, ''));
  if (relPath === null) {
    return new Response('Media non trovato.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const response = await serveMedia({
    relPath,
    rangeHeader: request.headers.get('range'),
    method: request.method,
  });
  return sendWebResponse(event, response);
});
