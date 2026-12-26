// Local development: starts the database, the website (`next dev`) and the worker together.
// Ctrl+C (or Ctrl+Break) stops all three. If one of them stops by itself, the rest are stopped too.
// Usage: npm run dev
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ensureDatabase, isDbReachable, onStopSignal, PORT, runPrisma, startDb, stopDb } from './db.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const nextCli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url))
const STOPPING = '\nStopping…'
// Exit code of a Windows program ended by Ctrl+C or Ctrl+Break (STATUS_CONTROL_C_EXIT).
const CONTROL_C_EXIT = 0xc000013a
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NODE_DISABLE_COMPILE_CACHE: '1',
  CHECKPOINT_DISABLE: '1',
}

/** @type {import('node:child_process').ChildProcess[]} */
const children = []
let stopping = false

onStopSignal((exitCode) => shutdown(exitCode, STOPPING))
const starting = start()
starting.catch((error) => shutdown(1, `Could not start: ${error.message}`))

async function start() {
  if (await isDbReachable()) {
    console.log(`Database: using the one already running on localhost:${PORT} (it stays running).`)
  } else {
    await startDb()
    // Asked to stop while the database was starting: stop it again.
    if (stopping) return stopDb()
    console.log(`Database: running on localhost:${PORT}.`)
  }
  await ensureDatabase('sherwani')
  if (stopping) return
  // Code pulled from GitHub may bring new database changes (migrations): apply any that are
  // missing. This only adds what's new; it never resets or empties the database.
  await runPrisma(['migrate', 'deploy'], { databaseUrl: process.env.DATABASE_URL, quiet: true })
  if (stopping) return

  // Only this laptop can open the dev site; Next.js would otherwise listen on the whole network.
  run('website', [nextCli, 'dev', '--hostname', 'localhost'])
  run('worker', ['--env-file-if-exists=.env', '--import', 'tsx', 'scripts/worker.ts'])
  console.log('Press Ctrl+C to stop everything.')
}

/** Starts a Node.js child process (no shell) that shares this console. */
function run(name, args) {
  const child = spawn(process.execPath, args, { cwd: root, env, stdio: 'inherit' })
  child.on('error', (error) => shutdown(1, `The ${name} could not start: ${error.message}`))
  child.on('exit', (code, signal) => {
    // Ctrl+C in the console reaches every process in it, so a child can stop before this
    // script hears about it. That is the user stopping everything, not a crash.
    if (code === 0 || code === CONTROL_C_EXIT || signal === 'SIGINT') shutdown(130, STOPPING)
    else shutdown(1, `The ${name} stopped (${signal ?? `exit code ${code}`}), so stopping the rest.`)
  })
  children.push(child)
}

/**
 * Stops everything, once. The children, then (on Windows) the database, are stopped
 * synchronously: on Ctrl+C, embedded-postgres's own exit hook runs right after this and ends
 * the process.
 */
function shutdown(exitCode, message) {
  if (stopping) return
  stopping = true
  process.exitCode = exitCode
  console.log(message)
  for (const child of children) killTree(child)
  Promise.all([stopDb(), starting.catch(() => {})]).then(
    () => console.log('Stopped.'),
    (error) => {
      console.error(`Could not stop the database: ${error.message}`)
      process.exitCode = 1
    },
  )
}

/** Stops a child and everything it started (`next dev` runs its server in a child process). */
function killTree(child) {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') {
    // Killing only the top process would leave next dev's server running and holding port 3000.
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}
