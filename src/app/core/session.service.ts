import { afterNextRender, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Sessione del sito lato client.
 *
 * Parla con le route Nitro:
 * - `GET  /api/auth/get-session` → `{ user, session } | null`
 * - `POST /api/login`            → `{ ok: true } | { ok: false, error }`
 * - `POST /api/logout`           → `{ ok: true }`
 *
 * I cookie sono same-origin: `fetch` li invia automaticamente.
 */

export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export type LoginError = 'unconfigured' | 'bad-credentials' | 'unexpected';

export type LoginResult = { readonly ok: true } | { readonly ok: false; readonly error: LoginError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readUser(value: unknown): SessionUser | null {
  if (!isRecord(value)) return null;
  const user = value['user'];
  if (!isRecord(user)) return null;
  const id = user['id'];
  const name = user['name'];
  const email = user['email'];
  if (typeof id !== 'string' || typeof name !== 'string' || typeof email !== 'string') return null;
  return { id, name, email };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly userSignal = signal<SessionUser | null>(null);
  private readonly loadedSignal = signal(false);
  private inflight: Promise<void> | null = null;

  readonly user = this.userSignal.asReadonly();
  readonly loaded = this.loadedSignal.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        void this.refresh();
      });
    }
  }

  /** Rilegge la sessione dal server (deduplicato). */
  refresh(): Promise<void> {
    if (this.inflight !== null) return this.inflight;
    this.inflight = this.fetchSession().finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  async login(username: string, password: string): Promise<LoginResult> {
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ user: username, password }),
      });
      const payload = await readJson(response);
      if (isRecord(payload) && payload['ok'] === true) {
        await this.refresh();
        return { ok: true };
      }
      const rawError = isRecord(payload) ? payload['error'] : null;
      if (rawError === 'unconfigured' || rawError === 'bad-credentials') {
        return { ok: false, error: rawError };
      }
      return { ok: false, error: 'unexpected' };
    } catch {
      return { ok: false, error: 'unexpected' };
    }
  }

  async logout(): Promise<void> {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } catch {
      // anche offline la sessione locale va chiusa
    }
    this.userSignal.set(null);
    this.loadedSignal.set(true);
  }

  private async fetchSession(): Promise<void> {
    try {
      const response = await fetch('/api/auth/get-session');
      const payload = await readJson(response);
      this.userSignal.set(readUser(payload));
    } catch {
      this.userSignal.set(null);
    } finally {
      this.loadedSignal.set(true);
    }
  }
}
