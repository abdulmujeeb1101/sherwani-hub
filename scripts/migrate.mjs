// Applies new database changes (migrations) and nothing else: no sample data, nothing reset or
// emptied. Run it on the live server after pulling new code (README, "Updating the live site").
// With this laptop's own database (localhost:5434) it starts it for the run if it isn't running.
// Usage: npm run db:migrate
import { isDbReachable, PORT, runPrisma, startDb, stopDb } from './db.mjs'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set (put it in .env).')
  process.exit(1)
}

const { hostname, port } = new URL(url)
const local = (hostname === 'localhost' || hostname === '127.0.0.1') && Number(port) === PORT

try {
  if (local && !(await isDbReachable())) await startDb()
  await runPrisma(['migrate', 'deploy'], { databaseUrl: url })
  console.log('Database changes applied.')
} catch (error) {
  console.error(`Could not apply the database changes: ${error.message}`)
  process.exitCode = 1
} finally {
  // Stops the database only if this script started it.
  await stopDb()
}
