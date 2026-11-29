import { defineEventHandler, sendWebResponse, toWebRequest } from 'h3';
import { auth } from '../../../auth';

/**
 * Mount dell'handler better-auth su `/api/auth/*`.
 *
 * Il client better-auth e la pagina di accesso parlano con questo endpoint.
 * Il self-registration via API è bloccato: l'account nasce solo dal login
 * con le credenziali del sito.
 */

const MOUNT = '/api/auth';
const BLOCKED = ['/sign-up'] as const;

export default defineEventHandler(async (event) => {
  const request = toWebRequest(event);
  const path = new URL(request.url).pathname.slice(MOUNT.length);

  if (BLOCKED.some((blocked) => path === blocked || path.startsWith(`${blocked}/`))) {
    return sendWebResponse(
      event,
      new Response('Not found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      }),
    );
  }

  return sendWebResponse(event, await auth.handler(request));
});
