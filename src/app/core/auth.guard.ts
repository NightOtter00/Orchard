import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { type CanActivateFn, Router } from '@angular/router';
import { SessionService } from '@/app/core/session.service';

/**
 * Guard client dell'area privata.
 *
 * Su SSR restituisce `true`: il middleware Nitro ha già bloccato la
 * richiesta prima del render. Nel browser verifica la sessione e, se
 * assente, riporta alla home con `?to=`.
 */
export const authGuard: CanActivateFn = async () => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) return true;

  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.loaded()) await session.refresh();
  if (session.user() !== null) return true;

  return router.createUrlTree(['/'], { queryParams: { to: router.url } });
};
