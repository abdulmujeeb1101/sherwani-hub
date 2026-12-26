// Setup, safe to run again at any time. Usage: npm run setup
// 1. .env: creates it from .env.example with new secrets and the local database URLs. If .env
//    already exists, adds only the settings that are new in .env.example; it never changes a value.
// 2. Database: starts it if it isn't running, creates the `sherwani` database, applies the
//    migrations, then stops the database again if this script started it.
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const envPath = fileURLToPath(new URL('../.env', import.meta.url))
const examplePath = fileURLToPath(new URL('../.env.example', import.meta.url))
const SETTING_LINE = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/

const secret = () => randomBytes(32).toString('hex')
const databaseUrl = (password, name) => `postgresql://sherwani:${password}@localhost:5434/${name}`

/** Settings that setup fills in itself, instead of copying the value in .env.example. */
const generated = {
  SESSION_SECRET: secret,
  OTP_PEPPER: secret,
  CRON_SECRET: secret,
  DB_PASSWORD: secret,
  DATABASE_URL: (values) => databaseUrl(values.DB_PASSWORD, 'sherwani'),
  TEST_DATABASE_URL: (values) => databaseUrl(values.DB_PASSWORD, 'sherwani_test'),
}

/** The value for a new setting. `values` holds the settings decided so far. */
function valueFor(key, exampleValue, values) {
  return generated[key] ? generated[key](values) : exampleValue
}

/** The settings in .env.example, in order, each with the comment lines just above it. */
function exampleSettings() {
  const settings = []
  let comments = []
  for (const line of readFileSync(examplePath, 'utf8').split(/\r?\n/)) {
    const match = SETTING_LINE.exec(line)
    if (match) {
      settings.push({ key: match[1], value: match[2], comments })
      comments = []
    } else {
      comments = line.startsWith('#') ? [...comments, line] : []
    }
  }
  return settings
}

function createEnv() {
  const values = {}
  const text = readFileSync(examplePath, 'utf8').replace(
    new RegExp(SETTING_LINE.source, 'gm'),
    (_line, key, value) => {
      values[key] = valueFor(key, value, values)
      return `${key}=${values[key]}`
    },
  )
  writeFileSync(envPath, text, { flag: 'wx', mode: 0o600 })
  console.log('Created .env with new secrets and the local database URLs.')
}

function addMissingSettings() {
  const text = readFileSync(envPath, 'utf8')
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const match = SETTING_LINE.exec(line)
    if (match) values[match[1]] = match[2]
  }

  const added = []
  let block = ''
  for (const { key, value, comments } of exampleSettings()) {
    if (key in values) continue
    values[key] = valueFor(key, value, values)
    block += [...comments, `${key}=${values[key]}`].join('\n') + '\n'
    added.push(key)
  }

  if (added.length === 0) {
    console.log('.env is up to date.')
    return
  }
  const separator = text.endsWith('\n') ? '\n' : '\n\n'
  appendFileSync(envPath, `${separator}# Added by npm run setup (new in .env.example):\n${block}`)
  console.log(`Added to .env: ${added.join(', ')}.`)
}

async function setUpDatabase() {
  const { ensureDatabase, isDbReachable, PORT, runPrisma, staffCount, startDb, stopDb } = await import('./db.mjs')
  if (await isDbReachable()) {
    console.log(`Database: already running on localhost:${PORT}.`)
  } else {
    await startDb()
    console.log(`Database: started on localhost:${PORT} for setup.`)
  }
  try {
    await ensureDatabase('sherwani')
    await runPrisma(['migrate', 'deploy'], { databaseUrl: process.env.DATABASE_URL })
    // Sample catalogue, content and demo data go into a new database only (no staff yet). On a
    // database in use, setup never brings samples back, resets prices or overwrites the shop's own
    // changes. New demo staff passwords are printed once and saved in .env.
    if ((await staffCount(process.env.DATABASE_URL)) === 0) {
      await runPrisma(['db', 'seed'], { databaseUrl: process.env.DATABASE_URL })
    } else {
      console.log('Database already in use: changes applied, no sample data added.')
    }
  } finally {
    // Stops the database only if this script started it.
    await stopDb()
  }
}

if (existsSync(envPath)) addMissingSettings()
else createEnv()
process.loadEnvFile(envPath)

try {
  await setUpDatabase()
  console.log('Setup finished.')
} catch (error) {
  console.error(`Setup could not finish: ${error.message}`)
  process.exitCode = 1
}
