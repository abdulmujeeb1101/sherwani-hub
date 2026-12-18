# Task 2 report: local database and dev runner

**Status: DONE_WITH_CONCERNS.** Everything is built and every check passes. Two deviations from
the brief need the controller's or user's OK:

1. Integration tests rebuild the test database with SQL instead of `prisma migrate reset`. Prisma
   blocks `migrate reset` for AI agents.
2. `prisma.config.ts` uses `process.env.DATABASE_URL`, not `env('DATABASE_URL')`. With `env()`, a
   fresh `npm install` fails.

Concern 3 also needs a ruling: `next dev` writes an `AGENTS.md` whenever an agent runs it.

## What I built

| File | What it is |
|---|---|
| `scripts/db.mjs` (new) | `startDb()`, `ensureDatabase(name)`, `stopDb()` as specified, plus three helpers the callers share: `isDbReachable()`, `runPrisma(args, {databaseUrl, quiet})` (Prisma CLI, no shell, update check off) and `onStopSignal(fn)`. CLI `start` runs until Ctrl+C/Ctrl+Break. Server settings: `.data/postgres`, port 5434, user `sherwani`, password `DB_PASSWORD`, persistent, `-c listen_addresses=localhost`, initialised only when `PG_VERSION` is missing. Also `--encoding=UTF8 --locale=C` and `authMethod: 'scram-sha-256'`. Postgres log output is kept for error messages; only FATAL/PANIC lines are printed. |
| `scripts/dev.mjs` (new) | Starts the database, or uses one already running (left running at the end). Then `ensureDatabase('sherwani')`, then spawns `process.execPath` with `node_modules/next/dist/bin/next dev` and `--env-file-if-exists=.env --import tsx scripts/worker.ts` (no shell). Ctrl+C, Ctrl+Break or SIGTERM: kills each child's whole tree synchronously (`taskkill /PID <pid> /T /F` via `spawnSync`), then `stopDb()`. If a child stops by itself, it stops the rest and exits 1. If a child exits from the console's own Ctrl+C (code 0 or `0xC000013A`), that counts as a user stop, not a crash. |
| `scripts/worker.ts` (new, R5 stub) | Logs `worker: idle, no jobs yet`, ticks every 30 s doing nothing, and exits 0 on SIGINT/SIGTERM. |
| `prisma/schema.prisma` (new) | Generator `prisma-client` → `../src/generated/prisma`; datasource with no url; `Setting(key @id, value Json, updatedAt @updatedAt)` (Task 3's shape). |
| `prisma.config.ts` (new) | `import 'dotenv/config'`; schema, `migrations.path`, `seed: 'tsx prisma/seed.ts'`; `datasource.url: process.env.DATABASE_URL` (see concern 2). |
| `prisma/migrations/20261128122127_init/` + `migration_lock.toml` (new) | Made by `prisma migrate dev --name init`. |
| `src/lib/db.ts` (new) | `export const db`, a `PrismaClient` with `new PrismaPg({ connectionString: process.env.DATABASE_URL })`, kept on `globalThis` outside production. |
| `tests/integration/db.test.ts` (new) | "Setting round-trips": upsert `{key:'probe', value:{a:1}}`, read it back, `expect(row?.value).toEqual({ a: 1 })`. |
| `tests/integration/global-setup.ts` (new) | Runs once per run. Starts the DB if it isn't reachable (and stops it in teardown only if it started it). Checks that `TEST_DATABASE_URL` is exactly `localhost:5434/sherwani_test`, recreates that database (`DROP … WITH (FORCE)` + `CREATE`), then `prisma migrate deploy` (quiet unless it fails). |
| `tests/integration/setup.ts` (replaced) | Sets `DATABASE_URL = TEST_DATABASE_URL` before any app import; throws if it's missing. |
| `scripts/setup.mjs` (grown, R2) | (a) Adds every key in `.env.example` that is missing from `.env`, with its comment lines, and never changes an existing value. Secrets and both DB URLs are generated, using the final `DB_PASSWORD`. Only key names are printed, never values. (b) Loads `.env`, starts the DB if 5434 isn't reachable, ensures `sherwani`, runs `prisma migrate deploy`, and stops the DB if it started it. Errors give a message and exit code 1. |
| `scripts/next.mjs`, `scripts/playwright.mjs` | R19: child env also sets `NODE_DISABLE_COMPILE_CACHE=1` and `CHECKPOINT_DISABLE=1`. |
| `.env.example` | R19 keys with comments; header updated for the merge behaviour. |
| `package.json` | `postinstall: prisma generate`, `dev`, `db:start`, `worker` exactly as given. |
| `eslint.config.mjs` | Ignores `src/generated/**`. tsc needs no change: the generated files carry `// @ts-nocheck`, and typecheck passes. |
| `vitest.config.mts` | Integration project: `globalSetup: ['tests/integration/global-setup.ts']`. |
| `docs/project-log.md` | §1 inside: `.data\postgres` (72 MB). §1 outside: `%APPDATA%\prisma-nodejs`. §2: 4 decisions. §3: the Task 2 row. The controller's own edits made during my task were kept. |

**Files changed: 19** (10 new, 9 modified). Generated, not hand-written: `src/generated/prisma/*`
(9 files, 106 KB), `.data/postgres` (72 MB), and 2 keys appended to `.env` by `npm run setup`.
`next-env.d.ts`: `next dev` switched it to `.next/dev/types`, so I restored the build version;
typecheck passes. `AGENTS.md` written by `next dev` was deleted (concern 3).

## Findings that changed the design

- **R6, Prisma 7.10.1 flags** (from `--help` and the CLI source): `migrate reset` has only `--force/--schema/--config`, and no `--skip-seed`. Neither `migrate reset` nor `migrate dev` seeds or runs `generate` any more, despite the `migrate dev` help text. `migrate dev` has `--url`.
- **Prisma AI-agent guard:** `migrate reset`, `db push --force-reset` and `db push --accept-data-loss` throw when `CLAUDECODE` (and other agents' variables) are set, unless `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` holds the user's own consent message. I did not set that variable and did not hide the agent variables.
- **embedded-postgres on Windows:**
  - `stop()` is `taskkill /pid … /f /t`. Postgres treats that as a crash: the next start logged "not properly shut down; automatic recovery in progress" and took **6.6–6.9 s**.
  - `stop()` never resolves if Postgres has already exited.
  - Importing the package installs `exit-hook`. On SIGINT/SIGTERM it stops every instance and calls `process.exit(130/143)`. A bare `process.exit()` makes it print a "SYNCHRONOUS TERMINATION NOTICE".
  - So none of my scripts call `process.exit` (they set `exitCode`). On Windows, `stopDb()` first runs Postgres's own `pg_ctl stop --mode fast --wait` (synchronously). When `postmaster.pid` is gone, it sets the instance's `process` field to `undefined`, so neither `stop()` nor the exit hook later runs `taskkill` against a PID Windows may have reused. If the clean stop fails, it falls back to `stop()`.
  - Measured: clean stop about 0.6–0.8 s; next start **1.1 s**, logging "database system was shut down"; `postmaster.pid` removed.
- **Signals from a non-interactive shell:** processes started here have Ctrl+C disabled (new process group), so Git Bash cannot deliver a real SIGINT. Ctrl+Break works: `/usr/bin/kill -f -W -s QUIT <winpid>` arrives as Node's `SIGBREAK`. Git for Windows' `kill -f` signals the target's process tree, children first, just as a real console Ctrl+C reaches every process. That is why dev.mjs counts a child's Ctrl+C exit as a user stop.
- **Fresh install:** `env('DATABASE_URL')` throws while the config loads, so `prisma generate` (and therefore `npm install`, via the new postinstall) fails before `.env` exists. Reproduced with `DOTENV_CONFIG_PATH=<missing>`: "PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL", exit 1. With `process.env.DATABASE_URL`, `generate` works, and `migrate deploy` stops with "The datasource.url property is required…" (exit 1).
- **tsx check for Tasks 14/15:** `node --import tsx` can import `src/lib/db.ts` (the ESM-format generated client) in this project without `"type": "module"`; it queried the dev DB.

## Commands and results (final code)

| Command | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | exit 0: 1 file, **2 passed** |
| `npm run test:int` (run plainly, as a user would) | exit 0: 1 file, **1 passed**, about 11–12 s (DB start, rebuild, migrate, test, clean stop); nothing on 5434 afterwards |
| A grep of all final logs for `warn\|error\|deprecat\|⚠\|notice` | nothing |
| `npm run setup` ×4 (first run, idempotency, with the migration, final) | exit 0 each time. First run 48.8 s (initdb, which also printed "Added to .env: NODE_DISABLE_COMPILE_CACHE, CHECKPOINT_DISABLE."). After that, ".env is up to date.", `.env` byte-identical (`cmp`), "No pending migrations to apply.", DB stopped |
| `npm run db:start` (background) + `npx prisma migrate dev --name init` | migration created and applied to `sherwani`. Postgres listened on 127.0.0.1:5434 and [::1]:5434 only |
| `npm run postinstall`; `prisma generate` with no `.env` | both exit 0 |
| DB checks while running | `UTF8`, collate/ctype `C`, `listen_addresses=localhost`, `scram-sha-256`, PostgreSQL 17.12. `pg_hba.conf` is scram-only |
| Which DB the test used | `sherwani_test` holds `{"key":"probe","value":{"a":1}}`; `sherwani` (dev) has the tables but **no rows** |
| Guard: `TEST_DATABASE_URL` set to the dev URL | `Error: TEST_DATABASE_URL must point at localhost:5434/sherwani_test.`, exit 1, DB never started |

## TDD evidence

- **RED 1:** `npm run test:int` with only `db.test.ts` written → `Error: Cannot find package '@/lib/db'`, `Test Files 1 failed (1)`, exit 1. Expected: no client, schema or database yet.
- **RED 2:** everything implemented except the migration → the harness started the DB, rebuilt `sherwani_test`, ran the test: `× Setting round-trips … The table \`public.Setting\` does not exist in the current database.`, `Tests 1 failed (1)`, exit 1. This is the brief's expected "no schema" failure, and it proves the test really queries the database.
- **GREEN:** after `migrate dev --name init` → `Test Files 1 passed (1)`, `Tests 1 passed (1)`, exit 0, DB stopped cleanly.

## How I verified dev shutdown

Each run used a helper script in my scratchpad (`devcheck.sh`, not in the project). It does this:

1. Lists `node.exe` PIDs before launch.
2. Finds the dev runner's own PID: the first new `node.exe` that MSYS doesn't know (npm's node is known to MSYS).
3. Polls `curl http://localhost:3000/` until 200.
4. Records every new `node.exe`, plus the Postgres postmaster from `netstat`.
5. Stops the runner, then checks each recorded PID with `tasklist`, the LISTENING sockets on :3000/:5434 with `netstat -ano`, and `postmaster.pid`.

| Test | How it was stopped | Result |
|---|---|---|
| **npm run dev** (npm → cmd → node), run twice | real Ctrl+Break via `kill -f -W -s QUIT <dev pid>` (whole tree, children first, as in a console) | HTTP **200**; "Stopping…" then "Stopped."; exit **130** (npm passed it through); all 6–7 processes gone (npm's node, dev runner, Next ×2–3, worker, postmaster with 6 `postgres.exe`); **nothing LISTENING on 3000 or 5434**; clean DB shutdown |
| Strict **SIGINT**, run twice | `--import` probe that calls `process.emit('SIGINT','SIGINT')` in the runner's own process. This is exactly how Node delivers a real signal, embedded-postgres's exit hook included. Children get nothing. | 200; exit **130**; all gone; nothing listening; clean shutdown |
| Strict **SIGBREAK** | same probe with SIGBREAK | exit **149**; all gone; clean |
| Real Ctrl+Break to a directly started runner | `kill -f` | exit 130, all gone. The first run, before my fix, said "The website stopped (exit code 3221225786)". That is how I found the children-first race and fixed it. |
| Worker crash | `taskkill /F` on the worker | "The worker stopped (exit code 1), so stopping the rest." → "Stopped.", exit 1, all gone |
| `next dev`'s top process killed | `taskkill /F` (no `/T`) | exit 1. Next's orphaned server (port 3000) exited by itself; all gone |
| DB already running (`db:start`) | SIGINT probe | dev says it is using the running database; after the stop, db:start's Postgres is **still running**, nothing on 3000 |
| `db:start` | real Ctrl+Break to its node only | "Stopping the database…" / "Database stopped.", exit 149, Postgres gone, clean |

## Self-review

- **Complete:** the brief, the controller's overrides, R1, R2, R5, R6 and R19 are all done. The only gaps are the deviations listed in the status line.
- **Fixed during review:**
  - Resolve `pg_ctl`'s path before the server starts, so a failed import can't leave a running server untracked.
  - Stop message changed to a neutral "Stopping…": it used to say "the database" even when dev was only using someone else's.
  - A child stopped by the console's own Ctrl+C now counts as a user stop, not a crash.
  - `setup.ts` turned into a module (no global `testUrl`).
  - `isDbReachable` JSDoc return type added.
  - Comments brought up to date.
- **YAGNI:** two judgement calls:
  - The `pg_ctl` clean stop (~10 lines): it saves ~5 s on every database start and avoids crash recovery.
  - Reusing an already-running database in dev.mjs: without it, running `db:start` alongside `npm run dev` fails with a lock error.
- **Clean output:** no warnings in test, lint or typecheck. Postgres chatter is hidden. No `SYNCHRONOUS TERMINATION NOTICE` on any path I ran.

## Concerns

1. **Test DB rebuild (needs OK).** `prisma migrate reset` (the brief) would make `npm run test:int` fail for every AI agent, which is every task in this plan. The replacement drops and re-creates only a database named exactly `sherwani_test` on `localhost:5434`; the code refuses any other value, which I tested with the dev URL. To keep `migrate reset` instead, change about 5 lines in `global-setup.ts`; integration tests would then need a human, or the user's consent message, on every run.
2. **`process.env.DATABASE_URL` in `prisma.config.ts` (needs OK).** Reason and proof above.
3. **`AGENTS.md` (needs a ruling).** Next 16.4 writes it in the project root whenever `next dev` detects an AI agent (`next/dist/server/lib/generate-agent-files.js`). It says "This is NOT the Next.js you know", read `node_modules/next/dist/docs/`. I deleted it after each of my runs. Every agent run of `npm run dev` will write it again. Two options: set `agentRules: false` in `next.config.ts`, or keep the file.
4. **A library internal is used.** `stopDb()` sets embedded-postgres's internal `process` field. The version is pinned exactly; the comment names the version; if the clean stop fails, the library's own stop runs. If the field is renamed in a future version, the next start falls back to the slow crash-recovery behaviour. Separately, if PostgreSQL fails to start after being spawned (not seen), the library's exit hook delays exit by 5 s.
5. **Next dev listens on all network interfaces** (`Network: http://192.168.0.5:3000`, `0.0.0.0:3000`). This repeats Task 1's heads-up: if the site should be laptop-only, pass `-H localhost`.
6. **R19 coverage.** The wrappers, `.env`, dev, setup and `test:int` add nothing to `%TEMP%\node-compile-cache` (3553 files before and after), and no `checkpoint-nodejs` folder appeared. `npm run typecheck`, `lint` and `test` don't load `.env`, so `tsc` and `eslint` still use the compile cache unless the variable is set in the shell. I exported it for my runs. This gap predates Task 2.
7. **Exit codes.** A user stop ends with 130 (Ctrl+C) or 149 (Ctrl+Break), following the usual 128 + signal convention, and embedded-postgres forces 130 on SIGINT anyway. npm printed no error lines for these.

## Outside the project folder

- **New:** `C:\Users\abdul.mohd\AppData\Roaming\prisma-nodejs\Config\commands.json` (52 bytes, `{"firstCommandTimestamp":…}`). The Prisma CLI writes it on first use regardless of settings (`Dw()` in its `cli.js`). My first `npx prisma --version` made it at 17:09:55. Logged; not deleted.
- **Checked clean:**
  - The `%LOCALAPPDATA%`, `%APPDATA%`, `%USERPROFILE%` and `%USERPROFILE%\.cache` listings differ from the before-snapshot (`.cache/task2-snapshot-before.txt`) only by `prisma-nodejs`.
  - `%TEMP%\node-compile-cache` is unchanged.
  - embedded-postgres's `pg-password-*` temp file was deleted by the library.
  - Controlled re-runs of `npm run setup`, `npm run test:int` and a full `npm run dev` cycle created nothing in `%TEMP%`. Two zero-byte files that appeared there during the session (`mat-debug-39248.log`, a GUID-named `.tmp`) come from other programs.
- My test helpers and probes live only in my scratchpad. No processes were left running.
