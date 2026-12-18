# Task 1 report: project skeleton, installs, tooling

**Status: DONE_WITH_CONCERNS.** Everything is built and every check passes. The concerns are three
small folders that the installed tools created outside the project (none deleted), and disk use
above the design's estimate.

## What I built

**Files created (19):**

| File | What it is |
|---|---|
| `.npmrc` | `cache=.cache/npm`, `update-notifier=false`, `fund=false` (exactly as specified) |
| `package.json` | The 32 §13 packages at exact pinned versions. Scripts: `setup`, `build`, `start`, `lint`, `typecheck`, `test`, `test:int`, `e2e`, `e2e:install` |
| `package-lock.json` | Written by `npm install` |
| `.env.example` | Every §7 variable with comments. Stand-ins `test`/`test`/`test`/`test`/`manual`/`rules`/`local`; secrets empty. Also `DB_PASSWORD`, `DATABASE_URL`, `TEST_DATABASE_URL`, `NEXT_TELEMETRY_DISABLED=1`, `TSX_DISABLE_CACHE=1`, `PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright` |
| `tsconfig.json` | `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, `@/*` → `./src/*`. Excludes `node_modules`, `.data`, `.cache`, `storage`, `.sdd`. Matches every value Next 16.4.6 enforces (the build did not rewrite it; hash checked before and after) |
| `next.config.ts` | `poweredByHeader: false`; `images.localPatterns: [{ pathname: '/media/**' }]`; `headers()` sends CSP from `buildCsp()`, HSTS (`max-age=63072000; includeSubDomains`, only when `NODE_ENV=production`), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Imports `./src/lib/security/csp` by relative path |
| `src/lib/security/csp.ts` | `buildCsp({ dev, analytics })` with exactly the R3 base policy; `'unsafe-eval'` only when `dev`. `analytics` is accepted but unused until Task 32. `next.config.ts` already passes the three `NEXT_PUBLIC_*` IDs, so Task 32 only needs to change `csp.ts` |
| `postcss.config.mjs` | `@tailwindcss/postcss` |
| `eslint.config.mjs` | Next 16 flat config (`eslint-config-next/core-web-vitals` + `/typescript`, checked on Context7). Ignores Next's defaults plus `.cache`, `.data`, `storage`, `.sdd` |
| `vitest.config.mts` | Projects `unit` (`tests/unit/**/*.test.{ts,tsx}`, node, Oxc `jsx.runtime: 'automatic'`) and `integration` (`tests/integration/**/*.test.ts`, node, `setupFiles: tests/integration/setup.ts`, `fileParallelism: false`). `resolve.tsconfigPaths: true` (built into Vite 8.4) so `@/` comes from tsconfig |
| `scripts/setup.mjs` | If `.env` is missing, copies `.env.example` and fills the 4 secrets (32 random bytes, hex), both DB URLs and the 3 tool settings. Writes with `wx` and mode 600. An existing `.env` is left untouched |
| `scripts/next.mjs` | Spawns `node_modules/next/dist/bin/next` with `process.execPath` (no shell), `NEXT_TELEMETRY_DISABLED=1`, args passed through, exit code passed back |
| `scripts/playwright.mjs` | Same pattern for `@playwright/test/cli.js` with an absolute `PLAYWRIGHT_BROWSERS_PATH` = `<project>\.cache\ms-playwright` |
| `scripts/screenshot.mjs` | `<url> <out.png> [width=1280]`. Sets the browsers path before a dynamic import of `@playwright/test`, saves a full-page PNG, creates the out folder, prints usage and exits 1 on bad args |
| `src/app/layout.tsx`, `src/app/page.tsx` | Minimal placeholders (`<html lang="en">`, metadata title, a heading and a line of text) |
| `src/app/globals.css` | `@import "tailwindcss" source("..");` (see deviation 2) |
| `tests/unit/smoke.test.ts` | The R17 CSP smoke test (2 tests), importing through `@/` |
| `tests/integration/setup.ts` | One-line placeholder (`export {}`) so `setupFiles` resolves. Task 2 replaces it |

**Generated, not hand-written:** `.env` (by `npm run setup`), `next-env.d.ts` (by `next build`),
`tsconfig.tsbuildinfo` (by `tsc`), `node_modules\`, `.next\`, `.cache\ms-playwright\`.

**Log:** `docs/project-log.md`:
- Section 1: all 32 packages moved from Planned to Inside, each with version, size and its big
  sub-packages; total rows for `node_modules`, `.cache\npm` and `.cache\ms-playwright`; 4 rows in
  Outside (the 3 new folders and the shared compile cache).
- Section 2: 2 decisions.
- Section 3: a work-done row.

## Deviations from the brief, and why

1. **`vitest.config.mts`, not `vitest.config.ts`.** With `vitest.config.ts`, Vite 8 printed this
   warning twice on every run: *"ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1).
   Use a `.mjs` extension or set "type": "module"…"*. `.mts` is explicit ESM, Vitest finds it
   automatically, and the warning is gone. I did **not** add `"type": "module"` to `package.json`:
   that would change how every `.js`/`.ts` file and the tsx scripts load, so it's a project-wide
   choice for whoever needs it (Prisma 7 in Task 2 may). Next loads `next.config.ts` by
   SWC-transpiling it to CommonJS (native TS loading is opt-in), so today's setup needs no
   `"type"`. I have not tested the config under `"type": "module"`.
2. **`globals.css` is `@import "tailwindcss" source("..");`, not bare `@import "tailwindcss";`.**
   Tailwind v4 scans every file under the working folder that isn't git-ignored, and this project
   has no git. With the bare import, the built CSS held about 45 utilities the app never uses
   (`table`, `hidden`, `underline`, `pt-44`, `z-9`…), picked up from files outside `src/` (such as
   `docs/`, `.sdd/`, `.cache/`): 12.4 KB of CSS. With `source("..")` (relative to `src/app/`, so `src/` only) it's 4.9 KB and
   holds exactly the page's 6 utilities (all 6 checked present). The first build compiled in 45 s
   before the change and 11 s after (part of that may be a warm disk).
3. **`.sdd` is excluded too** (tsconfig `exclude`, ESLint ignores). The review tool
   `.sdd/tools/snapshot.sh` copies `.ts`/`.tsx`/`.mjs` sources into `.sdd/snapshots/`. Without the
   exclude, `tsc`, `eslint .` and `next build`'s type check would also check those copies. ESLint
   ignores also mirror tsconfig's `.cache`, `.data`, `storage`.
4. **No `dev`, `worker` or `db:start` npm scripts yet.** Their script files don't exist, and under
   R2 their names and runners (`.mjs` or tsx) are for Task 2 (`db`, `dev`) and Task 14 (`worker`) to decide. Adding them now
   would point at missing files. The tasks that create those files should add the entries.
   `postinstall` is left out per R1.
5. **`test:int` is `node --env-file-if-exists=.env node_modules/vitest/vitest.mjs run --project integration`**
   (R2: integration tests need the DB settings from `.env`). `test` stays
   `vitest run --project unit` (unit tests need no env). `npm run test:int` currently says "No test
   files found, exiting with code 1", which is expected until Task 2 adds the first test; the
   config loads fine.
6. **Snapshot listings use `ls -1A`** (names only, one per line, plus dot-entries) so new hidden
   folders such as `.npm` or `.prisma` would also show.

## Commands run and results

| Step | Command | Result |
|---|---|---|
| 1 | listings → `.cache/snapshot-before.txt` | 131 lines, taken 16:00:22 before any install |
| 2 | `npm config get cache` | `C:\Users\abdul.mohd\Desktop\sherwani-hub\.cache\npm` (project `.npmrc` picked up) |
| 3 | `npm install` | **exit 0**, 236 s, "added 652 packages, and audited 659 packages". `.cache/npm/_cacache` exists. All 32 direct packages checked at their exact pinned versions |
| R4 | `npm run e2e:install` | **exit 0**, 68 s. Chrome for Testing 159.0.8154.6 (`chromium-1255`), `chromium_headless_shell-1255`, `ffmpeg-1013`, `winldd-1007`, all in `.cache\ms-playwright` |
| 4 | listings → `.cache/snapshot-after.txt`, `diff` | **2 new folders** (see Concerns) |
| extra | listings after all checks → `.cache/snapshot-after-checks.txt` | **1 more new folder** (see Concerns) |
| — | `npm run setup` (once, then again) | Created `.env`. 4 secrets are 64 hex chars each and all different. `DATABASE_URL=postgresql://sherwani:<DB_PASSWORD>@localhost:5434/sherwani`, `TEST_DATABASE_URL=…/sherwani_test`, tool settings set. The second run printed ".env already exists; left as it is." with the hash unchanged |
| 9 | `npm run typecheck` | **exit 0** |
| 9 | `npm run lint` | **exit 0**. JSON report: 13 files linted (all configs, 4 scripts, 3 `src` files, 2 tests), 0 errors, 0 warnings |
| 9 | `npm test` | **exit 0**, 1 file, 2 tests passed |
| 9 | `npm run build` | **exit 0**, Next.js 16.4.6 (Turbopack), routes `/` and `/_not-found` static, no warnings in the log, tsconfig unchanged |
| R4 | `node scripts/screenshot.mjs about:blank .sdd/shots/smoke.png` | exit 0, valid 1280×800 PNG. No args → usage line, exit 1 |

The final run of all four checks was on the final code (logs in `.cache/final-*.log`). A grep of
those logs for `warn|error|deprecat|⚠` finds nothing.

**Extra verification:**
- `npm run start -- -p 3100`, then `curl -D -` gives `200`, the exact CSP string (no
  `'unsafe-eval'`), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Referrer-Policy`,
  `Permissions-Policy`, and no `X-Powered-By`.
- Loading that page in the project's Chromium: no `securitypolicyviolation` events, no console
  errors or warnings, and the Next.js runtime scripts loaded (`window.next` present). So the CSP
  blocks nothing Next needs. Screenshot: `.sdd/shots/task-1-home.png`, with Tailwind styles
  applied. The server was then stopped; nothing is listening on 3100.
- A temporary `.tsx` unit test rendered `<p className="x">hi</p>` without importing React and
  passed, which proves the unit project's automatic JSX runtime. The probe file was deleted.

**Sizes** (`du -sh`):

| What | Size |
|---|---|
| `node_modules\` (32 direct packages + sub-packages; 652 installed) | 1016 MB |
| `.cache\ms-playwright\` | 744 MB (chromium 453 MB, headless shell 288 MB, ffmpeg 3.9 MB, winldd 0.3 MB) |
| `.cache\npm\` (download cache; was 176 MB) | 1.2 GB |
| `.next\` (build output) | 30 MB |

Per-package sizes are in the project log.

## TDD evidence

- **RED:** `npm test`, with `tests/unit/smoke.test.ts` written and `src/lib/security/csp.ts`
  missing:
  ```
  FAIL  |unit| tests/unit/smoke.test.ts
  Error: Cannot find package '@/lib/security/csp' imported from …/tests/unit/smoke.test.ts
  Test Files  1 failed (1)      Tests  no tests      exit=1
  ```
  This is the expected failure: the module under test didn't exist yet.
- **GREEN:** after writing `csp.ts`, `npm test` gives `Test Files 1 passed (1)`,
  `Tests 2 passed (2)`, exit 0. This also proves `@/` resolves in Vitest.
- **The test can fail (mutation check):** I made `'unsafe-eval'` unconditional. The result was
  `× allows only our own origin by default and never eval in production`,
  `AssertionError: expected 'default-src 'self'; script-src 'se…' not to contain ''unsafe-eval''`,
  `1 failed | 1 passed`. I restored the file and got 2 passed again.

## Self-review

- **Complete against brief + overrides:** all of steps 1–10, R1–R4, R9, R17 and the
  `.env`/setup values. The only gaps are the deliberate ones listed under deviations.
- **YAGNI:** no extra packages, no `postinstall`, no scripts for files that don't exist yet. The
  analytics hosts are left for Task 32. The placeholder pages are minimal. `next.mjs` and
  `playwright.mjs` repeat about 4 lines of spawn code. I kept that rather than adding a helper
  module, because each script stays readable on its own.
- **Fixed during review:** my `next.config.ts` comment first said the `@/` alias "doesn't apply"
  when Next loads the config. Next's SWC loader actually passes tsconfig `paths`, so I reworded
  it to the true reason: the config shouldn't depend on alias resolution.
- **Clean output:** no warnings left in test, lint, typecheck or build. The Vite warning was fixed
  by `.mts`, and the stray Tailwind classes were fixed by `source("..")`.

## Concerns

1. **New folders outside the project.** I deleted none of them. All three are recorded in the log's
   "Outside this folder" table:
   - `C:\Users\abdul.mohd\AppData\Roaming\Prisma\` (**20 MB**). This is Prisma's engine download
     cache: a copy of `schema-engine` that also sits in
     `node_modules\@prisma\engines\schema-engine-windows.exe`. It was made at 16:08:37 by the
     `@prisma/engines` postinstall during `npm install`. In Prisma 7.10.1
     (`@prisma/fetch-engine` `getRootCacheDir()`), Windows **always** uses `%APPDATA%\Prisma`
     when `APPDATA` is set, and no Prisma setting moves it. It's safe to delete; any future
     `npm install` re-creates it.
   - `C:\Users\abdul.mohd\AppData\Local\vitest\.vitest-secret-token` (**37 bytes**). Vitest 5.1.2
     creates an API token on **every** run (`resolveApiToken()`, at `%LOCALAPPDATA%\vitest` first;
     it falls back to `node_modules/.vitest` only if that fails). It was made by my first
     `npm test` at 16:15:47 and is reused after that. No Vitest setting moves it. Moving it would
     mean running Vitest with a changed `LOCALAPPDATA` (for example, a wrapper script like
     `next.mjs`), which I did not do without approval.
   - `C:\Users\abdul.mohd\AppData\Roaming\nextjs-nodejs\Config\` (**empty**). Next.js builds its
     telemetry settings store on every `next build/start/dev`, even with
     `NEXT_TELEMETRY_DISABLED=1`, and the `conf` package creates the folder on first read. Only CI
     or Docker detection moves it into `.next/cache`. Nothing is stored in it.
2. **Shared Node compile cache in temp.** `%TEMP%\node-compile-cache\v26.7.0-x64-8d7ad2ee` was
   already there (created 2026-09-08). It got new entries during this task: `tsc` and `eslint`
   call `module.enableCompileCache()`. It sits in the system temp folder and every Node tool on the
   machine shares it. `NODE_DISABLE_COMPILE_CACHE=1` turns it off (checked on Node 26.7.0), if
   the user wants that.
3. **Disk use above the design's estimate.** The Playwright browsers take 744 MB, against "~150–300 MB"
   in §13, because `install chromium` brings full Chrome for Testing plus the headless shell, FFmpeg and winldd.
   `install --only-shell chromium` would be smaller but drops headed Chrome. Also,
   `.cache\npm` grew to 1.2 GB. It's only a download cache: deleting it frees the space, and npm
   downloads again on the next install. `node_modules` (1016 MB) is inside the 1–1.5 GB estimate.
4. **npm notices (no action taken):**
   - npm marks `eslint@9.39.5` as deprecated ("no longer supported"). This was a known trade-off
     in the log.
   - `npm audit` reports 3 high, which is one issue: ReDoS in `effect` ≤3.22.0, used by the Prisma
     CLI's `@prisma/config`. npm's only "fix" is a downgrade to `prisma@6.12.0`, which conflicts
     with the approved 7.10.1. It's a dev-time CLI dependency, not app runtime code.
   - npm 11.19 warns that 4 install scripts (prisma preinstall, `@prisma/engines`,
     `@embedded-postgres/windows-x64`, esbuild) are "not yet covered by allowScripts". They **did**
     run this time (the schema engine exists; the embedded-postgres one is a no-op on Windows, as
     its `pg-symlinks.json` is `[]`). A future npm that blocks unapproved scripts by default would
     need `npm install-scripts approve …`.
5. **Heads-ups for later tasks:**
   - Task 2: the Prisma 7.10.1 CLI has an update check ("checkpoint") that writes to
     `%LOCALAPPDATA%\checkpoint-nodejs` unless `CHECKPOINT_DISABLE` is set in its environment. It
     doesn't run in this task.
   - Prisma 7 may want `"type": "module"`. If Task 2 adds it, `vitest.config.mts` and the `.mjs`
     scripts still work.
   - `next start` listens on all network interfaces by default (it printed
     `Network: http://192.168.0.5:3100`). If the site should be laptop-only like the database,
     the dev and start runners could pass `-H localhost`.
