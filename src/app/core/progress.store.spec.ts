import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressStoreCore } from '@/app/core/progress.store';

/**
 * Test dello store dei progressi attraverso la sua logica pura
 * (`ProgressStoreCore`): idratazione, azioni, throttle di persistenza e
 * sincronizzazione cross-tab. window/localStorage sono stub manuali.
 */

type StorageMap = Map<string, string>;

interface FakeWindow {
  readonly localStorage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
    readonly length: number;
    key(index: number): string | null;
  };
  addEventListener(type: string, listener: (event: StorageEvent) => void): void;
  removeEventListener(type: string, listener: (event: StorageEvent) => void): void;
}

function installFakeWindow(storage: StorageMap): { emitStorage(key: string | null): void } {
  const listeners: Array<(event: StorageEvent) => void> = [];

  const fakeWindow: FakeWindow = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => void storage.set(key, String(value)),
      removeItem: (key) => void storage.delete(key),
      get length() {
        return storage.size;
      },
      key: (index) => [...storage.keys()][index] ?? null,
    },
    addEventListener: (type, listener) => {
      if (type === 'storage') listeners.push(listener);
    },
    removeEventListener: () => undefined,
  };

  vi.stubGlobal('window', fakeWindow);

  return {
    emitStorage(key) {
      for (const listener of listeners) listener({ key } as StorageEvent);
    },
  };
}

let store: ProgressStoreCore | null = null;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-11-13T12:00:00Z'));
});

afterEach(() => {
  store?.dispose();
  store = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function createStore(storage: StorageMap): ProgressStoreCore {
  installFakeWindow(storage);
  store = new ProgressStoreCore();
  return store;
}

describe('ProgressStoreCore — idratazione', () => {
  it('legge le chiavi legacy e poi la chiave versionata (che vince)', () => {
    const storage: StorageMap = new Map([
      ['hub:pos:lezione-a', JSON.stringify(42)],
      ['hub:done:lezione-b', JSON.stringify(true)],
      ['hub:note:lezione-c', JSON.stringify('appunti')],
      [
        'hub:progress',
        JSON.stringify({
          version: 1,
          state: { pos: { 'lezione-a': 100 }, done: {}, notes: {}, doneAt: {} },
        }),
      ],
    ]);
    const core = createStore(storage);
    core.hydrate();

    expect(core.pos()['lezione-a']).toBe(100);
    expect(core.done()['lezione-b']).toBe(true);
    expect(core.notes()['lezione-c']).toBe('appunti');
  });

  it("l'idratazione è idempotente: la seconda chiamata non rilegge localStorage", () => {
    const storage: StorageMap = new Map([['hub:pos:lezione-a', JSON.stringify(42)]]);
    const core = createStore(storage);
    core.hydrate();

    storage.set('hub:pos:lezione-z', JSON.stringify(7));
    core.hydrate();

    expect(core.pos()['lezione-z']).toBeUndefined();
  });

  it("l'evento storage cross-tab rilegge lo stato", () => {
    const storage: StorageMap = new Map();
    const core = createStore(storage);
    const harness = installFakeWindow(storage);
    core.hydrate();

    storage.set(
      'hub:progress',
      JSON.stringify({
        version: 1,
        state: { pos: { x: 5 }, done: {}, notes: {}, doneAt: {} },
      }),
    );
    harness.emitStorage('hub:progress');

    expect(core.pos()['x']).toBe(5);
  });

  it('senza window (SSR) non esplode e lo stato resta vuoto', () => {
    vi.unstubAllGlobals();
    store = new ProgressStoreCore();
    store.hydrate();

    expect(store.state()).toEqual({ pos: {}, done: {}, notes: {}, doneAt: {} });
  });
});

describe('ProgressStoreCore — azioni e persistenza', () => {
  it('setPos aggiorna lo stato e persiste dopo il throttle di 300 ms', () => {
    const storage: StorageMap = new Map();
    const core = createStore(storage);
    core.hydrate();

    core.setPos('lezione-a', 123.5);
    expect(core.pos()['lezione-a']).toBe(123.5);
    expect(storage.get('hub:progress')).toBeUndefined();

    vi.advanceTimersByTime(300);
    expect(JSON.parse(storage.get('hub:progress') ?? '')).toEqual({
      version: 1,
      state: {
        pos: { 'lezione-a': 123.5 },
        done: {},
        notes: {},
        doneAt: {},
      },
    });
  });

  it('clearPos cancella la posizione', () => {
    const storage: StorageMap = new Map();
    const core = createStore(storage);
    core.hydrate();

    core.setPos('lezione-a', 10);
    core.clearPos('lezione-a');
    vi.advanceTimersByTime(300);

    expect(core.pos()['lezione-a']).toBeUndefined();
    expect(JSON.parse(storage.get('hub:progress') ?? '').state.pos).toEqual({});
  });

  it('markDone registra doneAt; unmarkDone elimina entrambi', () => {
    const storage: StorageMap = new Map();
    const core = createStore(storage);
    core.hydrate();

    const now = Date.now();
    core.markDone('lezione-a');
    expect(core.done()['lezione-a']).toBe(true);
    expect(core.doneAt()['lezione-a']).toBe(now);

    core.unmarkDone('lezione-a');
    expect(core.done()['lezione-a']).toBeUndefined();
    expect(core.doneAt()['lezione-a']).toBeUndefined();
  });

  it('setNote salva la nota', () => {
    const storage: StorageMap = new Map();
    const core = createStore(storage);
    core.hydrate();

    core.setNote('lezione-c', 'appunti');
    expect(core.notes()['lezione-c']).toBe('appunti');
  });
});
