// Runs once per `npm run test:int`, before any test file. It starts the local database server if
// it isn't running, then rebuilds the test database from the migrations, so every run starts
// with empty tables. Only `sherwani_test` is ever touched; the dev database is left alone.
//
// It drops and recreates the test database instead of running `prisma migrate reset`: Prisma
// refuses `migrate reset` whenever an AI coding agent runs it, and agents run these tests.
import pg from 'pg'
import { isDbReachable, PORT, runPrisma, startDb, stopDb } from '../../scripts/db.mjs'

export async function setup() {
  const url = testDatabaseUrl()
  if (!(await isDbReachable())) await startDb()
  try {
    await recreateDatabase(url)
    await runPrisma(['migrate', 'deploy'], { databaseUrl: url.href, quiet: true })
  } catch (error) {
    await stopDb()
    throw error
  }
}

/** Stops the database server if `setup` started it. */
export async function teardown() {
  await stopDb()
}

/** TEST_DATABASE_URL, checked so that a wrong value can never wipe another database. */
function testDatabaseUrl(): URL {
  const value = process.env.TEST_DATABASE_URL
  if (!value) throw new Error('TEST_DATABASE_URL is not set. Run `npm run setup` first.')
  const url = new URL(value)
  if (url.hostname !== 'localhost' || url.port !== String(PORT) || url.pathname !== '/sherwani_test') {
    throw new Error(`TEST_DATABASE_URL must point at localhost:${PORT}/sherwani_test.`)
  }
  return url
}

async function recreateDatabase(url: URL) {
  const name = url.pathname.slice(1)
  const admin = new URL(url)
  admin.pathname = '/postgres'
  const client = new pg.Client({ connectionString: admin.href })
  await client.connect()
  try {
    await client.query(`DROP DATABASE IF EXISTS ${client.escapeIdentifier(name)} WITH (FORCE)`)
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`)
  } finally {
    await client.end()
  }
}
