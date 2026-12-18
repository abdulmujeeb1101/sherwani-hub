### Task 1: Project skeleton, installs, tooling

**Files:**
- Create: `package.json`, `.npmrc`, `.env.example`, `tsconfig.json`, `next.config.ts`,
  `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `scripts/setup.ts`,
  `scripts/next.ts`, `scripts/playwright.ts`.
- Create: `src/app/layout.tsx`, `src/app/page.tsx` (placeholder), `tests/unit/smoke.test.ts`.

**Interfaces:**
- **npm scripts:**

  | Script | Runs |
  |---|---|
  | `dev` | `scripts/dev.ts` |
  | `setup` | `scripts/setup.ts` |
  | `worker` | `scripts/worker.ts` |
  | `db:start` | `scripts/db.ts start` |
  | `build` | `scripts/next.ts build` |
  | `start` | `scripts/next.ts start` |
  | `lint` | `eslint .` |
  | `typecheck` | `tsc --noEmit` |
  | `test` | `vitest run --project unit` |
  | `test:int` | `vitest run --project integration` |
  | `e2e` | `scripts/playwright.ts test` |
  | `e2e:install` | `scripts/playwright.ts install chromium` |
  | `postinstall` | `prisma generate` |

- `scripts/setup.ts`:
  - Creates `.env` from `.env.example` if it's missing, filling `SESSION_SECRET`, `OTP_PEPPER`,
    `CRON_SECRET` and `DB_PASSWORD` with 32 random bytes (hex).
  - Then runs the database start, `prisma migrate deploy` and the seed (Tasks 2, 3, 15).
- Path alias: `@/*` → `src/*`.

- [ ] **Step 1:** Before installing, take a snapshot of the directory listings of
  `%LOCALAPPDATA%`, `%APPDATA%`, `%USERPROFILE%\.cache` and `%USERPROFILE%`. Save it to
  `.cache/snapshot-before.txt`.
- [ ] **Step 2:** Write `.npmrc` (`cache=.cache/npm`, `update-notifier=false`, `fund=false`). Write
  `package.json` with the exact pinned versions from §13: dependencies vs devDependencies as listed.
  Include `@anthropic-ai/sdk` only if the user approved it.
- [ ] **Step 3:** Run `npm install` from the project folder. Expected: exit 0, and
  `.cache/npm/_cacache` exists.
- [ ] **Step 4:** Take the snapshot again and diff it with the first. **Expected: no new folders
  outside the project.** If one appears, stop and tell the user. Record the result in the log.
- [ ] **Step 5:** Write `tsconfig.json`:
  - `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, paths `@/*`.
  - Exclude `.data`, `.cache`, `storage`.
- [ ] **Step 6:** Write `next.config.ts`:
  - `poweredByHeader: false`; `images.localPatterns` for `/media/**`.
  - `headers()` returns the security headers from §7: CSP built by `buildCsp()` in
    `src/lib/security/csp.ts` (Task 32 fills in the analytics hosts), plus HSTS in production,
    `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` and
    `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- [ ] **Step 7:** Write `eslint.config.mjs` from `eslint-config-next` (check Context7 for Next 16 flat
  config). Write `vitest.config.ts` with two projects:
  - `unit`: `tests/unit/**/*.test.ts`, node environment.
  - `integration`: `tests/integration/**/*.test.ts`, `setupFiles: tests/integration/setup.ts`,
    `fileParallelism: false`.
- [ ] **Step 8:** Write `tests/unit/smoke.test.ts` (`expect(1 + 1).toBe(2)`), a minimal layout and a
  minimal page.
- [ ] **Step 9:** Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Expected:
  all exit 0.
- [ ] **Step 10:** Log: every installed package and its size, the snapshot result, and the work done.

