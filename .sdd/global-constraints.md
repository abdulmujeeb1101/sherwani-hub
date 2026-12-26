# Global constraints (copied verbatim from docs/plan.md, plus pre-flight rulings that bind every task)

## From the plan

- **Folder:**
  - Every file lives in the project folder. Since 2026-12-26 that is the laptop copy
    `C:\Users\abdul.mohd\Desktop\sherwani-hub-github` (a clone of GitHub `main`); the server copy
    `/home/toudev/abdul_workspace/sherwani-hub` is left unchanged meanwhile, so the two never need merging.
    Never write elsewhere; the only exception is OS temp files that the tool itself deletes.
  - **Git (changed 2026-12-18 by the user):** local git, one commit per task. Push only to the user's
    own GitHub repo once they connect it; never force-push.
- **Installs:**
  - Install only the packages and versions in §13. Anything else needs the user's OK first.
  - Every install, decision and finished task goes into `docs/project-log.md`.
- **Scripts:**
  - Run as `node --env-file=.env --import tsx scripts/<name>.ts`, never shell-specific syntax.
  - `.env` sets `NEXT_TELEMETRY_DISABLED=1` and `TSX_DISABLE_CACHE=1`.
  - `.npmrc` sets `cache=.cache/npm` and `update-notifier=false`.
  - `PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright`.
- **Money:**
  - Always whole paise (`number`, integer). Each priced line is rounded to the rupee (100 paise).
  - Shown with `formatINR`. Prices shown always include GST.
- **Time:**
  - Stored in UTC.
  - Calendar logic (event dates, slots, financial year, deadlines) runs in `Asia/Kolkata`.
- **Trust and access:**
  - The server recomputes every price; any client-sent price is ignored.
  - Every server action and route Zod-parses its input, then calls `requireCustomer()` or
    `requireStaff(...)` before touching data. `proxy.ts` only redirects.
  - Data shown to tailors never includes phone, email, address or payment fields.
- **Sample content:** seed rows have `isSample = true` and show a "Sample" badge.
- **Colours** are exactly as in §6: `#0B3D2E #0F6B4F #B8913A #E6C877 #FBF7EE #F3EAD7 #1E1B16 #7A1F2B`.
- **Next 16:** `params`, `searchParams`, `cookies()` and `headers()` are async. Use `src/proxy.ts`,
  not `middleware.ts`.
- **Prisma 7:**
  - Generator `prisma-client` with output `src/generated/prisma`.
  - `PrismaPg` driver adapter.
  - URL and seed are set in `prisma.config.ts`.
- **Before using a library API you aren't sure of,** check Context7 docs.
- **Database:**
  - Dev: `postgresql://sherwani:<DB_PASSWORD>@localhost:5434/sherwani`.
  - Tests: `…/sherwani_test`.

## Pre-flight rulings that bind every task

- **Git replaces snapshots** (2026-12-18). After each task: add a row to `docs/project-log.md`
  (section 3, "Work done": date, task number, what was built, test result), then commit. Installs go
  in section 1. `.sdd/snapshots/` is kept only as history.
- **Hooks** (`.claude/settings.json`, 2026-12-18): a guard blocks risky shell commands (force push,
  package installs, deleting the database); each edited file is linted; a turn can't end until
  typecheck + lint (0 warnings) + unit tests pass, with at most 2 fix attempts before stopping to ask.
- **The user steers from the phone (Remote Control):** work through the tasks one after another,
  committing each, until the user says stop. No time limit (removed 2026-12-19). Stop early only when
  blocked on a decision only the user can make, or when the 2-attempt fix limit is hit.
- **Script runner** (R2): scripts that must run before `.env` exists, or that don't import app code,
  are plain `.mjs` files run with plain `node`. Scripts that import app code (`scripts/worker.ts`,
  `prisma/seed.ts`) use tsx. npm scripts that need env vars use `node --env-file-if-exists=.env …`.
- **Screenshots** (R4): visual checks use `node scripts/screenshot.mjs <url> <out.png> [width]`
  (the project's own Playwright + Chromium in `.cache/ms-playwright`). Save images to `.sdd/shots/`.
  Never use a Playwright MCP browser.
- **Execution order** (R10, R13): 1–11, 14, 12, 13, 15, 16, 19, 17, 18, 20–34.
