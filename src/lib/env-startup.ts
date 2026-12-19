// Node-only part of the startup check (imported by src/instrumentation.ts in the Node runtime):
// print what's wrong with .env and exit, instead of a server that answers every page with an error.
import { assertEnv } from '@/lib/env'

export function checkEnvAtStartup(): void {
  try {
    assertEnv()
  } catch (err) {
    console.error(`\nSherwani Hub did not start.\n${err instanceof Error ? err.message : String(err)}\n`)
    process.exit(1)
  }
}
