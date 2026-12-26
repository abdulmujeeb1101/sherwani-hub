// The local PostgreSQL 17 server from the embedded-postgres package. Its files live in
// .data/postgres and it listens on localhost:5434 only.
// Usage: `npm run db:start` runs it until Ctrl+C. Other scripts import the functions below.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'

export const PORT = 5434
const USER = 'sherwani'
const root = fileURLToPath(new URL('..', import.meta.url))
const dataDir = path.join(root, '.data', 'postgres')
const prismaCli = path.join(root, 'node_modules', 'prisma', 'build', 'index.js')
const STOP_EXIT_CODES = { SIGINT: 130, SIGTERM: 143, SIGBREAK: 149 }

/** The server this process started. `stopDb` only ever stops this one. */
let running
/** Windows only: Postgres's own pg_ctl, used by `stopDb` for a clean shutdown. */
let pgCtl

function password() {
  const value = process.env.DB_PASSWORD
  if (!value) throw new Error('DB_PASSWORD is not set. Run `npm run setup` first.')
  return value
}

/**
 * Whether something already accepts connections on localhost:5434.
 * @returns {Promise<boolean>}
 */
export function isDbReachable() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: 'localhost', port: PORT })
    socket.setTimeout(1000)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => resolve(false))
  })
}

/**
 * Starts the server, first creating .data/postgres if it has no PG_VERSION file yet.
 * @returns {Promise<EmbeddedPostgres>}
 */
export async function startDb() {
  if (running) return running
  if (process.platform === 'win32') {
    // From the Windows binaries package that embedded-postgres itself runs Postgres from.
    pgCtl ??= (await import('@embedded-postgres/windows-x64')).pg_ctl
  }

  // Postgres logs a lot. Keep its recent lines for error messages; show only serious problems.
  const recentLog = []
  const server = new EmbeddedPostgres({
    databaseDir: dataDir,
    port: PORT,
    user: USER,
    password: password(),
    authMethod: 'scram-sha-256',
    persistent: true,
    // UTF-8 for any script and the ₹ sign; the C locale sorts the same on every machine.
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    postgresFlags: ['-c', 'listen_addresses=localhost'],
    onLog: (message) => {
      recentLog.push(message)
      if (recentLog.length > 50) recentLog.shift()
      if (/\b(FATAL|PANIC):/.test(message)) process.stderr.write(message)
    },
  })

  if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('Database: creating .data/postgres (first run only)…')
    await server.initialise()
  }
  try {
    await server.start()
  } catch {
    throw new Error(
      `PostgreSQL did not start on localhost:${PORT}. Its last messages:\n${recentLog.join('')}`,
    )
  }
  running = server
  return server
}

/** Creates the database `name` on the server, unless it already exists. */
export async function ensureDatabase(name) {
  const client = new pg.Client({
    host: 'localhost',
    port: PORT,
    user: USER,
    password: password(),
    database: 'postgres',
  })
  await client.connect()
  try {
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`)
  } catch (error) {
    // 42P04 = duplicate_database: it already exists, which is fine.
    if (error.code !== '42P04') throw error
  } finally {
    await client.end()
  }
}

/**
 * How many staff accounts the database at `databaseUrl` has (after migrating). 0 means a new
 * database, the only kind `npm run setup` puts the sample data into.
 * @returns {Promise<number>}
 */
export async function staffCount(databaseUrl) {
  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    const { rows } = await client.query('SELECT count(*)::int AS n FROM "StaffUser"')
    return rows[0].n
  } finally {
    await client.end()
  }
}

/**
 * Stops the server this process started. A server started elsewhere keeps running.
 * On Windows the shutdown itself happens before this returns, so a stop handler can rely on it.
 * @returns {Promise<void>}
 */
export function stopDb() {
  const server = running
  running = undefined
  if (!server) return Promise.resolve()
  if (pgCtl) {
    // On Windows, embedded-postgres's stop() kills Postgres with `taskkill /F`. Postgres treats
    // that as a crash and spends about 5 s on recovery at its next start. So ask Postgres to shut
    // down cleanly and wait for it.
    spawnSync(pgCtl, ['stop', '--pgdata', dataDir, '--mode', 'fast', '--wait'], {
      stdio: 'ignore',
    })
    // A clean shutdown removes postmaster.pid. Then tell embedded-postgres (17.12.0-beta.19: its
    // `process` field) that its server process is gone. Otherwise its stop(), and its exit hook
    // on Ctrl+C, would still run `taskkill /F` on that process ID later, when Windows may have
    // given the ID to another program. If the clean shutdown failed, stop() kills Postgres.
    if (!existsSync(path.join(dataDir, 'postmaster.pid'))) server.process = undefined
  }
  return server.stop()
}

/**
 * Runs the project's Prisma CLI (no shell) with DATABASE_URL set to `databaseUrl`.
 * With `quiet`, its output is shown only if it fails.
 * @param {string[]} args
 * @param {{ databaseUrl: string, quiet?: boolean }} options
 * @returns {Promise<void>}
 */
export function runPrisma(args, { databaseUrl, quiet = false }) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [prismaCli, ...args], {
      cwd: root,
      stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        CHECKPOINT_DISABLE: '1',
        NODE_DISABLE_COMPILE_CACHE: '1',
      },
    })
    let output = ''
    child.stdout?.on('data', (chunk) => (output += chunk))
    child.stderr?.on('data', (chunk) => (output += chunk))
    child.once('error', reject)
    child.once('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`prisma ${args.join(' ')} failed (exit code ${code}).\n${output}`))
    })
  })
}

/**
 * Calls `stop(exitCode)` once when this process is asked to stop: Ctrl+C (SIGINT), Ctrl+Break
 * (SIGBREAK, Windows) or SIGTERM. It runs before embedded-postgres's own exit hook, which on
 * SIGINT and SIGTERM stops the server this process started and then ends the process. So
 * anything that must happen before the database goes away has to happen synchronously.
 * @param {(exitCode: number) => void} stop
 */
export function onStopSignal(stop) {
  let stopped = false
  for (const [signal, exitCode] of Object.entries(STOP_EXIT_CODES)) {
    process.prependListener(signal, () => {
      if (stopped) return
      stopped = true
      stop(exitCode)
    })
  }
}

// CLI: `node scripts/db.mjs start`
if (import.meta.main) {
  if (process.argv[2] !== 'start') {
    console.error('Usage: node scripts/db.mjs start')
    process.exitCode = 1
  } else if (await isDbReachable()) {
    console.log(`A database is already running on localhost:${PORT}.`)
  } else {
    try {
      await startDb()
      console.log(`Database running on localhost:${PORT}. Press Ctrl+C to stop it.`)
      onStopSignal((exitCode) => {
        process.exitCode = exitCode
        console.log('Stopping the database…')
        stopDb().then(() => console.log('Database stopped.'))
      })
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
}
