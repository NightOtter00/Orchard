import {
  afterNextRender,
  computed,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Store dei progressi — port di AppleCore `src/lib/progress.ts` su signals.
 *
 * Storage layout (identico ad AppleCore, per non perdere i dati esistenti):
 * - `hub:progress` → chiave singola versionata `{ version, state }`
 * - le chiavi legacy `hub:pos:*`, `hub:done:*`, `hub:note:*` vengono lette
 *   all'idratazione e non sono più scritte.
 *
 * - persist con throttle 300 ms (solo trailing)
 * - sync cross-tab sull'evento `storage`
 * - azioni: setPos / clearPos / markDone / unmarkDone / setNote
 */

export interface ProgressState {
  readonly pos: Readonly<Record<string, number>>;
  readonly done: Readonly<Record<string, boolean>>;
  readonly notes: Readonly<Record<string, string>>;
  readonly doneAt: Readonly<Record<string, number>>;
}

interface MutableProgressState {
  pos: Record<string, number>;
  done: Record<string, boolean>;
  notes: Record<string, string>;
  doneAt: Record<string, number>;
}

const STORAGE_KEY = 'hub:progress';
const VERSION = 1;
const LEGACY_PREFIXES = ['hub:pos:', 'hub:done:', 'hub:note:'] as const;

const EMPTY_STATE: ProgressState = Object.freeze({
  pos: Object.freeze({}),
  done: Object.freeze({}),
  notes: Object.freeze({}),
  doneAt: Object.freeze({}),
});

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === 'number' && Number.isFinite(raw)) out[key] = raw;
  }
  return out;
}

function booleanMap(value: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === 'boolean') out[key] = raw;
  }
  return out;
}

function stringMap(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === 'string') out[key] = raw;
  }
  return out;
}

/**
 * Logica pura dello store, senza Angular: i test la istanziano direttamente
 * e il servizio `ProgressStore` aggiunge solo idratazione e lifecycle.
 */
export class ProgressStoreCore {
  private readonly currentSignal = signal<ProgressState>(EMPTY_STATE);
  private readonly hydratedSignal = signal(false);

  readonly state = this.currentSignal.asReadonly();
  readonly pos = computed(() => this.currentSignal().pos);
  readonly done = computed(() => this.currentSignal().done);
  readonly notes = computed(() => this.currentSignal().notes);
  readonly doneAt = computed(() => this.currentSignal().doneAt);
  readonly hydrated = this.hydratedSignal.asReadonly();

  private timer: ReturnType<typeof setTimeout> | null = null;
  private storageListener: ((event: StorageEvent) => void) | null = null;

  /** Idrata da localStorage. Idempotente; no-op su SSR. */
  hydrate(): void {
    if (this.hydratedSignal() || typeof window === 'undefined') return;

    this.currentSignal.set(readSnapshot(this.currentSignal()));
    this.hydratedSignal.set(true);

    const onStorage = (event: StorageEvent): void => {
      if (event.key === null) return;
      const known =
        event.key === STORAGE_KEY || LEGACY_PREFIXES.some((prefix) => event.key?.startsWith(prefix));
      if (!known) return;
      this.currentSignal.set(readSnapshot(this.currentSignal()));
    };

    window.addEventListener('storage', onStorage);
    this.storageListener = onStorage;
  }

  /** Rimuove listener e timer (test e teardown). */
  dispose(): void {
    if (this.storageListener !== null) {
      window.removeEventListener('storage', this.storageListener);
      this.storageListener = null;
    }
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  setPos(lessonId: string, seconds: number): void {
    this.update((state) => ({ ...state, pos: { ...state.pos, [lessonId]: seconds } }));
  }

  /** Reset della posizione di ripresa (video completato o riavviato). */
  clearPos(lessonId: string): void {
    this.update((state) => {
      const pos = { ...state.pos };
      delete pos[lessonId];
      return { ...state, pos };
    });
  }

  markDone(lessonId: string): void {
    this.update((state) => ({
      ...state,
      done: { ...state.done, [lessonId]: true },
      doneAt: { ...state.doneAt, [lessonId]: Date.now() },
    }));
  }

  unmarkDone(lessonId: string): void {
    this.update((state) => {
      const done = { ...state.done };
      delete done[lessonId];
      const doneAt = { ...state.doneAt };
      delete doneAt[lessonId];
      return { ...state, done, doneAt };
    });
  }

  setNote(lessonId: string, note: string): void {
    this.update((state) => ({ ...state, notes: { ...state.notes, [lessonId]: note } }));
  }

  private update(updater: (previous: ProgressState) => ProgressState): void {
    this.currentSignal.set(updater(this.currentSignal()));
    this.persistThrottled();
  }

  private persistThrottled(): void {
    if (typeof window === 'undefined' || this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.persist();
    }, 300);
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: VERSION, state: this.currentSignal() }),
      );
    } catch {
      // quota piena o storage disabilitato: i progressi restano in memoria
    }
  }
}

function readSnapshot(previous: ProgressState): ProgressState {
  const next: MutableProgressState = {
    pos: { ...previous.pos },
    done: { ...previous.done },
    notes: { ...previous.notes },
    doneAt: { ...previous.doneAt },
  };

  // Prima le chiavi legacy, poi la chiave versionata sovrascrive.
  try {
    const total = window.localStorage.length;
    for (const prefix of LEGACY_PREFIXES) {
      for (let index = 0; index < total; index += 1) {
        const key = window.localStorage.key(index);
        if (key === null || !key.startsWith(prefix)) continue;
        const id = key.slice(prefix.length);
        if (id === '') continue;
        const raw = window.localStorage.getItem(key);
        if (raw === null) continue;
        const value = parseJson(raw);
        if (prefix === 'hub:pos:' && typeof value === 'number' && Number.isFinite(value)) {
          next.pos[id] = value;
        } else if (prefix === 'hub:done:' && typeof value === 'boolean') {
          next.done[id] = value;
        } else if (prefix === 'hub:note:' && typeof value === 'string') {
          next.notes[id] = value;
        }
      }
    }
  } catch {
    // localStorage inaccessibile: si resta sullo stato precedente
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = parseJson(raw);
      if (isRecord(parsed) && parsed['version'] === VERSION) {
        const state = parsed['state'];
        if (isRecord(state)) {
          next.pos = { ...next.pos, ...numberMap(state['pos']) };
          next.done = { ...next.done, ...booleanMap(state['done']) };
          next.notes = { ...next.notes, ...stringMap(state['notes']) };
          next.doneAt = { ...next.doneAt, ...numberMap(state['doneAt']) };
        }
      }
    }
  } catch {
    // payload corrotto: si tiene ciò che è stato letto dalle chiavi legacy
  }

  return next;
}

/**
 * Servizio Angular: idrata dopo il primo render (browser) per non leggere
 * localStorage durante SSR/hydration.
 */
@Injectable({ providedIn: 'root' })
export class ProgressStore extends ProgressStoreCore {
  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    super();
    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        this.hydrate();
      });
    }
  }
}
