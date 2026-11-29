# Port AppleCore → Orchard (Analog + Angular 22)

> Documento di piano. Sessione Plan del 26 novembre 2026.
> Fonte di verità: `C:\Users\Stefy\Documents\Dev\AppleCore`.
> Destinazione: `C:\Users\Stefy\Documents\Dev\orchard` (app Analog 2.9.7 + Angular 22).
> Media: `C:\Users\Stefy\Documents\Dev\Canopy` (repo privato `OtterCloud00/Canopy`).
> Stato: **piano approvato, nessuna implementazione ancora eseguita**.

---

## 1. Obiettivo e perimetro

Portare l'app Next.js `AppleCore` su Analog/Angular mantenendo comportamento e design, ma con idiomi Angular.

Perimetro funzionale da preservare:

- landing pubblica, catalogo corsi, login;
- hub privato con dashboard, corsi e lezioni;
- un solo account sito tramite `SITE_USER` / `SITE_PASS`, sessione 30 giorni;
- progressi, resume, note personali, ricerca, statistiche;
- player video con hotkeys, PDF viewer, liste moduli virtualizzate;
- tema light/dark/auto;
- media protetti con streaming Range/206 e supporto file spezzati.

Fuori perimetro (per ora):

- scelta del deploy (Node/VPS vs Cloudflare Workers);
- conversione effettiva dei media in HEVC/7z (attività del repo Canopy);
- redesign grafico: si porta il design system AppleCore, con brand Orchard.

---

## 2. Decisioni bloccate

| # | Decisione | Valore |
|---|---|---|
| D1 | Brand | **Orchard** |
| D2 | Media locali | `MEDIA_DIR=C:\Users\Stefy\Documents\Dev\Canopy` (in `.env.local`, gitignored) |
| D3 | Deploy | **sospeso**: nessun preset Nitro, nessun wrangler; route media portabile |
| D4 | Stile codice | TypeScript ispirato a C# 15, ma Angular-native |
| D5 | Split media | supporto **legacy `.partNNN`** + target **7z + `split-manifest.json`** |
| D6 | Virtual scroll | Angular CDK (`@angular/cdk/scrolling`) |
| D7 | Markdown note | `marked` + `highlight.js` lazy, HTML escapato prima del parse |
| D8 | Auth | better-auth con memory adapter, cookie 30 giorni, mount Nitro |
| D9 | Storage progressi | stesse chiavi AppleCore (`hub:*`) per non perdere i dati |

---

## 3. Architettura di destinazione

- **Routing**: file-based Analog in `src/app/pages/`.
- **SSR**: Angular SSR + middleware Nitro per `/hub`; guard Angular per la navigazione client.
- **Server**: route Nitro/h3 in `src/server/routes/` per auth e media.
- **Stato progressi**: `ProgressStore` con signals.
- **Media**: mai in `public/`; solo route protetta `/media/**`.
- **UI**: design system AppleCore in `src/styles.css`, font self-hosted, Tailwind 4 + typography.
- **Liste lunghe**: CDK virtual scroll.
- **Deploy**: default Node; codice pronto anche per GitHub raw su Workers.

### Route

| URL | File Analog |
|---|---|
| `/` | `src/app/pages/index.page.ts` |
| `/courses` | `src/app/pages/courses.page.ts` |
| `/auth` | `src/app/pages/auth.page.ts` |
| `/hub` | `src/app/pages/hub/index.page.ts` |
| `/hub/:courseId` | `src/app/pages/hub/[courseId].page.ts` |
| `/hub/:courseId/l/:lessonId` | `src/app/pages/hub/[courseId]/l/[lessonId].page.ts` |
| 404 | `src/app/pages/[...notFound].page.ts` (opzionale) |

### Server route

| Endpoint | File |
|---|---|
| `/api/auth/**` | `src/server/routes/api/auth/[...all].ts` |
| `POST /api/login` | `src/server/routes/api/login.post.ts` |
| `POST /api/logout` | `src/server/routes/api/logout.post.ts` |
| `/media/**` | `src/server/routes/media/[...path].ts` |
| guard `/hub` | `src/server/middleware/auth.ts` |

---

## 4. Mappa file AppleCore → Orchard

| AppleCore | Orchard |
|---|---|
| `src/app/layout.tsx` | `src/app/app.ts` + `index.html` |
| `src/app/page.tsx` | `src/app/pages/index.page.ts` |
| `src/app/courses/page.tsx` | `src/app/pages/courses.page.ts` |
| `src/app/auth/page.tsx` + `AuthForm.tsx` | `src/app/pages/auth.page.ts` + `components/auth-form.ts` |
| `src/app/hub/page.tsx` | `src/app/pages/hub/index.page.ts` |
| `src/app/hub/[courseId]/page.tsx` | `src/app/pages/hub/[courseId].page.ts` |
| `src/app/hub/[courseId]/l/[lessonId]/page.tsx` | `src/app/pages/hub/[courseId]/l/[lessonId].page.ts` |
| `src/app/hub/Guard.tsx` + `src/proxy.ts` | `src/server/middleware/auth.ts` + `core/auth.guard.ts` |
| `src/app/hub/HubHome.tsx` | `components/hub-home.ts` |
| `src/components/CourseBody.tsx` | `components/course-body.ts` |
| `src/components/LessonBody.tsx` | `components/lesson-body.ts` |
| `src/components/VideoPlayer.tsx` + `usePlayerHotkeys.ts` | `components/video-player.ts` (hotkeys con `@HostListener`) |
| `src/components/NoteMarkdown.tsx` | `components/note-markdown.ts` |
| `src/components/Header.tsx` | `components/header.ts` |
| `src/components/AuthHeader.tsx` | `components/auth-header.ts` |
| `src/components/Footer.tsx` | `components/footer.ts` |
| `src/components/CoreMark.tsx` | `components/core-mark.ts` |
| `src/components/ThemeToggle.tsx` | `components/theme-toggle.ts` |
| `src/components/Progress.tsx` | `components/progress-bar.ts` |
| `src/components/Badge.tsx` | `components/badge.ts` |
| `src/components/Banner.tsx` | `components/banner.ts` |
| `src/components/Button.tsx` | `components/button.ts` |
| `src/lib/catalog.ts` | `src/app/core/catalog.ts` |
| `src/data/catalog.json` | `src/data/catalog.json` |
| `src/lib/progress.ts` | `src/app/core/progress.store.ts` |
| `src/lib/progress-stats.ts` | `src/app/core/progress-stats.ts` |
| `src/lib/search.ts` | `src/app/core/search.ts` |
| `src/lib/auth-client.ts` | `src/app/core/session.service.ts` |
| `src/lib/auth.ts` | `src/server/lib/auth.ts` |
| `src/lib/server/auth.ts` | `src/server/lib/access.ts` |
| `src/lib/server/auth-actions.ts` | `src/server/routes/api/login.post.ts` + `logout.post.ts` |
| `src/app/api/auth/[...all]/route.ts` | `src/server/routes/api/auth/[...all].ts` |
| `src/app/media/[...path]/route.ts` | `src/server/routes/media/[...path].ts` |
| `src/lib/media.ts` | `src/server/lib/media.ts` |
| `src/app/globals.css` | `src/styles.css` |
| `scripts/build-catalog.mjs` | `scripts/build-catalog.mjs` |
| `scripts/build-search-index.mjs` | `scripts/build-search-index.mjs` |
| `public/search-index.json` | `public/search-index.json` |

File nuovi rispetto ad AppleCore:

- `src/server/lib/media-manifest.ts`
- `scripts/build-split-manifest.mjs`
- `public/split-manifest.json`
- `src/app/core/format.ts`
- `docs/MEDIA.md`
- `docs/DEPLOY.md`
- `docs/STILE.md`
- `eslint.config.js`, `.prettierrc`, `.editorconfig`
- `.env.example`

---

## 5. Stile TypeScript ispirato a C# 15

Riferimento: .NET 11 / C# 15 (rilasciato l'11 novembre 2026 alla .NET Conf 2026).

C# 15 non ha un equivalente 1:1 in TypeScript: si allineano **stile e contratti**, non le feature del linguaggio.

### Mappatura

| C# 15 | TypeScript / Angular |
|---|---|
| `record` / `record struct` | `interface` con proprietà `readonly` + factory/`satisfies` |
| nullable reference types | `strictNullChecks` + `T \| null`, niente `!` |
| pattern matching / switch expression | unioni discriminate + `switch` esaustivo con `never` |
| primary constructor | `inject()` + campi `private readonly` |
| collection expressions | array `readonly` + spread, `Readonly<Record<K,V>>` |
| `required` / `init` | `readonly` + factory, `satisfies` sui config |
| file-scoped namespace | alias di path `@/*` → `src/*` |
| XML doc comments | JSDoc `/** ... */` in italiano |
| `nameof` | nessun equivalente: evitato |
| `async`/`await` + `Task<T>` | `async`/`await` + `Promise<T>` esplicito |

### Regole

- **Contratti espliciti**: `interface` per ogni modello, proprietà `readonly`; `type` per le unioni; niente `any`; `unknown` ai confini (fetch, env) con type guard.
- **Nullabilità**: `T | null` per l'assenza di dominio; `undefined` solo per parametri opzionali; niente `!`; `??` e `?.`; `switch` esaustivo con controllo `never`.
- **Immutabilità**: `const` di default; `readonly T[]` / `ReadonlyArray<T>` in input; `Readonly<Record<K,V>>` per le mappe; aggiornamenti per copia.
- **Membri e tipi**: tipi in `PascalCase`; membri in `camelCase` (vincolo dei template Angular); campi `private readonly`; servizi con `inject()`.
- **Funzioni**: tipi espliciti su parametri e ritorno per le API pubbliche; `Promise<T>` esplicito; niente floating promises.
- **Risultati attesi vs eccezioni**: unioni discriminate `{ ok: true } | { ok: false; error }` per i flussi previsti; eccezioni solo per invarianti.
- **Pattern**: unioni discriminate per `LessonType`, `AuthReason`, `MediaSource`; `satisfies` per `routeMeta`, manifest e costanti; `as const` per le tuple.
- **File**: un componente/servizio per file, nome file `kebab-case`, classe `PascalCase`; eccezione obbligata: le pagine Analog devono fare `export default`.
- **Import**: alias `@/*` → `src/*` (`paths` in `tsconfig` + `vite-tsconfig-paths`); `import type` per i tipi.
- **Commenti**: JSDoc `/** ... */` in italiano, come i commenti XML di C#; niente commenti ovvi.
- **Formattazione**: Prettier, 2 spazi, single quote, semicolons, trailing comma, 100 colonne.

### Tooling per zero warning/errori

`tsconfig.json`:

- `resolveJsonModule`, `paths` (`@/*` → `src/*`);
- `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`;
- restano `strict`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`, `forceConsistentCasingInFileNames`;
- `exactOptionalPropertyTypes` lasciato fuori per non entrare in conflitto con gli input Angular.

ESLint flat config:

- `angular-eslint` + `typescript-eslint` recommended-type-checked;
- regole: `no-explicit-any`, `no-floating-promises`, `consistent-type-imports`, `explicit-module-boundary-types`, `prefer-readonly`, regole template Angular.

Script:

```json
{
  "lint": "eslint .",
  "typecheck": "tsc -p tsconfig.app.json --noEmit",
  "format:check": "prettier --check .",
  "verify": "npm run typecheck && npm run lint && npm test && npm run build"
}
```

`console.warn` solo in sviluppo con `isDevMode()`; nessun `console.log` in produzione.

---

## 6. Brand Orchard

- `index.html`: titolo e description "Orchard".
- Header, home, pagina auth, footer: "Orchard" al posto di "AppleCore".
- Email sintetica better-auth: `<user>@orchard.local`.
- Footer: "Built with Analog".
- `CoreMark` resta il marchio (mela): cambia solo il testo del brand.
- Chiavi localStorage: restano `hub:progress`, `hub:pos:*`, `hub:done:*`, `hub:note:*` per non perdere i progressi esistenti.

---

## 7. Auth

### Server

`src/server/lib/auth.ts`:

- `betterAuth` con `memoryAdapter`;
- `emailAndPassword` con `autoSignIn: true`, `minPasswordLength: 4`;
- sessione 30 giorni + `cookieCache` 30 giorni;
- `secret` da `BETTER_AUTH_SECRET`, fallback `SESSION_SECRET`, fallback `user:pass`;
- `emailForUser(user)` → `<user>@orchard.local`;
- niente `nextCookies()`: i cookie sono inoltrati dalle route h3.

`src/server/lib/access.ts`:

- `checkCredentials(user, pass)`:
  - nessuna credenziale configurata → `{ ok: false, error: "unconfigured" }`;
  - username dopo trim, password esatta;
  - altrimenti `{ ok: true }`.
- `checkAuth(headers)` → `{ authed, reason }` con `reason: "session" | "dev-open" | "unconfigured" | "none"`;
- dev-open se mancano le credenziali e non si è in produzione;
- in produzione senza credenziali → `unconfigured`.

### Route

- `api/auth/[...all].ts`: mount di `auth.handler`; blocco `/sign-up`.
- `api/login.post.ts`: valida il body, prova `signUpEmail` (primo login), poi `signInEmail`; inoltra i `Set-Cookie` con `appendResponseHeader`; risponde `{ ok: true }` o `{ ok: false, error }`.
- `api/logout.post.ts`: `signOut`, inoltro cookie di cancellazione, `{ ok: true }`.

### Middleware e guard

`src/server/middleware/auth.ts` (nome `01.auth.ts` per l'ordine):

- solo `/hub` e `/hub/*`;
- autenticato → next;
- `unconfigured` in produzione → 500 prima del render;
- non autenticato → redirect `/?to=<path>` (302).

`src/app/core/auth.guard.ts`:

- su server ritorna `true` (ci pensa il middleware);
- su browser verifica `SessionService`, altrimenti redirect `/?to=...`;
- usato in `routeMeta.canActivate` delle pagine hub.

### Client

`SessionService`:

- signals `user`, `loaded`;
- `GET /api/auth/get-session`;
- `login()` → `POST /api/login`;
- `logout()` → `POST /api/logout`;
- header con placeholder durante il caricamento, come AppleCore.

---

## 8. Progress store

`ProgressStore` con signals:

- stato: `pos`, `done`, `notes`, `doneAt`;
- azioni: `setPos`, `clearPos`, `markDone`, `unmarkDone`, `setNote`;
- storage: chiave versionata `hub:progress` (`{ version, state }`) + lettura legacy `hub:pos:*`, `hub:done:*`, `hub:note:*`;
- persist throttled 300 ms trailing;
- sync cross-tab su evento `storage`;
- idratazione in `afterNextRender` (browser) per evitare mismatch di hydration;
- `VideoPlayer` applica il resume con un `effect` quando sia `hydrated()` sia `loadedmetadata` sono pronti.

---

## 9. Media: Canopy + piano compressione

### Configurazione

`.env.local` (gitignored):

```env
MEDIA_DIR=C:\Users\Stefy\Documents\Dev\Canopy
```

`.env.example`:

```env
MEDIA_DIR=../Canopy
MEDIA_GH_REPO=OtterCloud00/Canopy
MEDIA_GH_REF=main
GH_TOKEN=
SITE_USER=
SITE_PASS=
BETTER_AUTH_SECRET=
```

- Niente submodule e niente `public/media` in Orchard.
- I media non vanno mai in `public/`: Vite li servirebbe staticamente bypassando l'auth.
- In codice: `MEDIA_DIR`, fallback `APPLECORE_MEDIA_DIR`, poi `media/`.
- Il percorso assoluto personale sta solo in `.env.local`.

### Stato attuale vs target del piano Canopy

| Aspetto | Oggi in Canopy | Target del piano |
|---|---|---|
| Split | `_split/<cartella>/<stem>_parts/<stem>.mp4.partNNN` | `_split/<cartella>/<nome>.mp4.7z.001...` |
| Nomi | troncati a 36 caratteri | stessa convenzione |
| Ricomposizione | concat binaria delle parti | volumi 7z `-mx0` + `split-manifest.json` con byte-range |
| Codec | H.264 + 6 AV1 | HEVC 720p + 6 AV1 preesistenti |

La conversione effettiva dei media (encode HEVC, split 7z, SHA-256, README) resta un'attività del repo Canopy. Il porting supporta entrambi i layout durante la transizione.

### Ordine di risoluzione

1. **Manifest 7z** (`split-manifest.json`): entry per il path richiesto → volumi con `offset`/`size` dei byte del file originale.
2. **Legacy `_parts` `.partNNN`**: lista delle parti e concatenazione.
3. **File singolo** esatto.
4. **GitHub raw** con la stessa logica; per listare volumi/parti si usa la **Contents API**, non il probing `MAX_PARTS`.

Per i nomi troncati: risoluzione della cartella `_parts` o del volume per **prefisso normalizzato**, non per uguaglianza esatta.

### `split-manifest.json`

Generato in build da `scripts/build-split-manifest.mjs` (`npm run manifest`, agganciato a `prebuild`):

```json
{
  "version": 1,
  "entries": {
    "widgetkit/Getting Started/05 - What's New in Xcode 15.mp4": {
      "totalSize": 58400000,
      "volumes": [
        {
          "path": "widgetkit/_split/Getting Started/05 - What's New in Xcode 15.mp4.7z.001",
          "offset": 32,
          "size": 52428800
        },
        {
          "path": "widgetkit/_split/Getting Started/05 - What's New in Xcode 15.mp4.7z.002",
          "offset": 0,
          "size": 5971200
        }
      ]
    }
  }
}
```

- `offset` = offset nel volume dove iniziano i byte del file originale;
- `size` = quanti byte del file stanno in quel volume;
- il generatore calcola l'offset dall'header 7z (archivi `-mx0` a file singolo) e verifica con `SHA256SUMS.txt`/hash;
- la route **non parla 7z a runtime**: fa ranged read/GET su `[offset, offset+size)` e concatena;
- schema tipizzato in `src/server/lib/media-manifest.ts`.

### Route media

- `GET`/`HEAD`, Range/206/416, `Content-Range`, `Accept-Ranges`, `Content-Length`;
- streaming senza bufferizzare;
- mappatura del range richiesto del file originale sui range dei volumi;
- guard anti path traversal (`..`, path risolto fuori da `MEDIA_DIR`);
- fallback legacy/parti/file singolo se il manifest non c'è o è vuoto;
- `VideoPlayer` gestisce l'errore di codec (rischio HEVC) con messaggio e link di download.

### Docs

- `docs/MEDIA.md`: layout Canopy attuale e target, 7z, manifest, env, flusso di ricomposizione.
- Niente submodule/pin `c1349ae`: al suo posto `MEDIA_DIR` / `MEDIA_GH_REPO`.
- La regola "AV1 solo dove necessario" diventa "HEVC 720p ovunque + 6 AV1 preesistenti; split in volumi 7z".
- `docs/DEPLOY.md` con opzioni TBD.

---

## 10. UI e design system

- Copia di `globals.css` in `src/styles.css`; rimozione completa degli stili di default del template.
- Font: `@fontsource-variable/fraunces` + `@fontsource-variable/instrument-sans`; sostituzione delle variabili `--font-*` di `next/font`. Verificare se Fraunces include gli assi `SOFT`/`WONK`; in caso contrario usare il file `full` o accettare il solo `wght`.
- `@plugin "@tailwindcss/typography"`; se Tailwind non vede le classi nei template `.ts`, aggiungere `@source "./app/**/*.ts";`.
- `index.html`: `lang="it"`, titolo/description Orchard, icona, script anti-flash del tema.
- `App` = header + `<router-outlet />` + footer, senza max-width/padding del template.
- Componenti: header, footer, core-mark, theme-toggle, auth-header, badge, progress-bar, banner, button, hub-home, course-body, lesson-body, video-player, note-markdown.

### Tema

- `ThemeToggle` con signal + localStorage + `matchMedia`;
- script anti-flash identico ad AppleCore in `index.html`;
- classi `light`/`dark`/`data-theme` su `<html>`.

### Virtual scroll

- `@angular/cdk/scrolling`: `cdk-virtual-scroll-viewport` con `itemSize="45"`, `max-h-[24rem]`, soglia >15 lezioni;
- righe a linea singola con `truncate`, così l'altezza fissa 45 px è corretta;
- alternativa futura: `@tanstack/angular-virtual` per righe multiriga.

---

## 11. Player, note, ricerca, statistiche

### Video player

- salvataggio posizione ogni 5 s durante `timeupdate`;
- resume a `saved - 3` solo se `saved > 5` e lontano dalla fine (>15 s);
- `ended` → `clearPos`;
- "Ricomincia da capo" con conferma inline a due click;
- hotkeys: Spazio/K, ←/J, →/L, F, N/P; esclusione di input/textarea/select/contentEditable;
- prefetch della lezione successiva con `Range: bytes=0-1` a idle;
- gestione errore codec con link di download.

### Note markdown

- escape HTML → `marked.parse` → `highlight.js` importato solo se ci sono `<pre>`;
- rendering con `[innerHTML]` + `DomSanitizer` (input già escapato);
- classi `prose`.

### Ricerca e statistiche

- indice lazy `/search-index.json`, fallback al catalogo locale;
- stesse funzioni pure AppleCore: `courseStats`, `dailyCompletions`, `recentCompletions`, `fmtDays`;
- sparkline SVG nel template con `@for`.

---

## 12. Deploy (sospeso)

- Nessun `nitro.preset`, nessun `wrangler.toml`.
- Build di default su preset Nitro Node.
- Route media portabile:
  - filesystem locale se disponibile;
  - GitHub raw + `GH_TOKEN` altrimenti.
- `node:fs` importato dinamicamente e protetto, così un futuro build Cloudflare non lo include.
- `docs/DEPLOY.md` elenca le due strade (Node/VPS e Cloudflare Workers) con implicazioni su sessioni better-auth in-memory e media, senza decidere ora.
- `npm run build` non richiede `GH_TOKEN` in sviluppo.

---

## 13. Fasi

### Fase 0 - Pulizia, dipendenze, stile

- Rimozione welcome/hello/stili demo.
- Dipendenze: `better-auth`, `@angular/cdk`, `@fontsource-variable/fraunces`, `@fontsource-variable/instrument-sans`, `highlight.js`, `@tailwindcss/typography`.
- `tsconfig` strict + `paths` `@/*` + `resolveJsonModule`.
- ESLint/Prettier/EditorConfig, script `verify`.
- `.env.local` con `MEDIA_DIR` Canopy, `.env.example`.

### Fase 1 - Design system e brand Orchard

- `src/styles.css` da `globals.css`, font, typography.
- `index.html` con tema anti-flash, titolo/description Orchard.
- `App`, header, footer, CoreMark, ThemeToggle, Badge, ProgressBar, Banner, Button, AuthHeader.
- Brand Orchard centralizzato.

### Fase 2 - Dati e librerie client

- `catalog.json` + `catalog.ts` con contratti `readonly`.
- `ProgressStore` signals + test.
- `progress-stats.ts`, `search.ts`, `format.ts` + test.
- `SessionService`.

### Fase 3 - Pagine pubbliche e auth client

- Home, catalogo, form login (Reactive Forms), redirect `?to=`.
- Header reattivo alla sessione, logout.

### Fase 4 - Server auth

- `server/lib/auth.ts`, `server/lib/access.ts`.
- Route `/api/auth/[...all]`, `/api/login`, `/api/logout`.
- Middleware `/hub` con redirect e 500 "unconfigured".

### Fase 5 - Media

- `server/lib/media.ts` + `media-manifest.ts`.
- `scripts/build-split-manifest.mjs`.
- Supporto manifest 7z + legacy `.partNNN` + file singolo + GH raw.
- Range mapping, path traversal guard, error UI codec.
- Docs media.

### Fase 6 - Hub

- Dashboard, corso, lezione, video player, note markdown, prev/next, prefetch, hotkeys, virtual scroll CDK.

### Fase 7 - Verifica e docs

- Test portati, `npm run verify`, `npm run manifest`, `npm run build`, `npm run preview`.
- Smoke test completo.
- `docs/DEPLOY.md` (TBD), `docs/MEDIA.md`, aggiornamento docs AppleCore rilevanti.

---

## 14. Verifica e criteri di accettazione

Comandi obbligatori:

```powershell
npm run typecheck
npm run lint
npm test
npm run manifest
npm run build
npm run preview
```

Controlli:

- nessun warning Angular di hydration (`NG0500`) su home, catalogo, hub, lezione;
- nessun errore `strictTemplates`;
- nessun `any` implicito/esplicito;
- nessun warning Tailwind per `@plugin`/`@source`;
- nessun import Node (`node:fs`, `node:path`) nel bundle client;
- nessun media in `public/`;
- media: 401 anonimo, 206 con Range autenticato, 404 file inesistente, 416 range invalido, HEAD corretto;
- video split: playback e seek sia legacy `.partNNN` sia 7z+manifest;
- note markdown, tema, ricerca, virtual scroll, resume, hotkeys.

Smoke test manuale:

- `/` e `/courses` 200 senza login;
- `/hub` senza sessione → redirect `/?to=...`;
- `/auth` → login → `/hub` 200;
- media protetti e PDF viewer;
- mobile: header, liste, player.

---

## 15. Rischi

| Rischio | Mitigazione |
|---|---|
| Split Canopy con nomi troncati | risoluzione per prefisso + lista parti/volumi |
| Deploy non deciso | route media portabile, nessun preset, docs TBD |
| Hydration + localStorage | idratazione in `afterNextRender`, resume via `effect` |
| Tailwind 4 e template Angular | `@source` esplicito se serve |
| Font Fraunces assi `SOFT`/`WONK` | verificare fontsource, usare `full` o solo `wght` |
| better-auth memory | sessioni perse al restart/riciclo isolate (come AppleCore) |
| Media fuori da `public/` | regola tassativa e review |
| Path traversal | guard su path risolto dentro `MEDIA_DIR` |
| HEVC non decodificabile | messaggio + download; fallback AV1 per singolo file (piano Canopy) |
| Windows path 260 | mantenere nomi troncati Canopy |

---

## 16. Punti aperti

- Deploy: Node/VPS o Cloudflare Workers (rimandato).
- Stile "massimo C#": se si vogliono membri `PascalCase`, prefisso `I`, 4 spazi, va confermato; default attuale è C#-inspired Angular-native.
- Chiavi localStorage: restano `hub:*`; eventuale rename a `orchard:*` richiede migrazione una-tantum.

---

## 17. Nota operativa

Questo documento è stato scritto in Plan mode nella cartella consentita:

`C:\Users\Stefy\.opencode\plan\orchard-port-plan.md`

Per averlo nel repository, con l'agent di implementazione attivo va copiato in:

`C:\Users\Stefy\Documents\Dev\orchard\PORTING-PLAN.md`
