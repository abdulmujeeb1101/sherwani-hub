### Task 2: Local database and dev runner

**Files:**
- Create: `scripts/db.ts`, `scripts/dev.ts`, `prisma.config.ts`, `prisma/schema.prisma` (generator,
  datasource and `Setting` only), `src/lib/db.ts`, `tests/integration/setup.ts`,
  `tests/integration/db.test.ts`.

**Interfaces:**
- **Produces** `scripts/db.ts`:
  - `startDb(): Promise<EmbeddedPostgres>`: initialises `.data/postgres` if `PG_VERSION` is
    missing; port 5434; `listen_addresses=localhost`; user `sherwani`; password `DB_PASSWORD`.
  - `ensureDatabase(name: string): Promise<void>`: ignores the "already exists" error.
  - `stopDb(): Promise<void>`.
  - CLI `start`: runs until Ctrl+C.
- **Produces** `src/lib/db.ts`: `export const db: PrismaClient`, a singleton on `globalThis` in dev,
  using `PrismaPg({ connectionString: process.env.DATABASE_URL })`.
- **Produces** `scripts/dev.ts`:
  - `startDb()`, then `ensureDatabase('sherwani')`.
  - Spawns `node node_modules/next/dist/bin/next dev` and
    `node --env-file=.env --import tsx scripts/worker.ts` (no shell).
  - On SIGINT it kills both, then `stopDb()`.
- **Produces** `tests/integration/setup.ts`:
  - Starts the db if it isn't reachable, then `ensureDatabase('sherwani_test')`.
  - Sets `DATABASE_URL` to the test DSN, then runs `prisma migrate reset --force --skip-seed` once
    per run (guarded by a lock file in `.cache`).

- [ ] **Step 1:** Write the failing test `tests/integration/db.test.ts`: "Setting round-trips".
  Upsert `{ key: 'probe', value: { a: 1 } }`, read it back, expect `value.a === 1`.
- [ ] **Step 2:** Run `npm run test:int`. Expected: FAIL (no database or schema).
- [ ] **Step 3:** Implement `scripts/db.ts`, `prisma.config.ts` (schema `prisma/schema.prisma`,
  migrations `prisma/migrations`, seed `tsx prisma/seed.ts`), the minimal schema and
  `src/lib/db.ts`. Check the `embedded-postgres` API in `node_modules/embedded-postgres/README.md`.
- [ ] **Step 4:** Run `npm run db:start` in the background, then
  `npx prisma migrate dev --name init`. Expected: the migration is created and applied.
- [ ] **Step 5:** Run `npm run test:int`. Expected: PASS.
- [ ] **Step 6:** Implement `scripts/dev.ts`. Run `npm run dev`. Expected: http://localhost:3000
  returns 200. Ctrl+C stops all three processes (`netstat` shows nothing on 5434 afterwards).
- [ ] **Step 7:** Log.

