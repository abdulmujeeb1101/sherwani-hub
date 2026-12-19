// Runs once when the server starts: stop with a clear message if .env is missing something or is
// unsafe for production (see src/lib/env.ts). Skipped while building, so `npm run build` works
// without the live keys.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return
  const { checkEnvAtStartup } = await import('@/lib/env-startup')
  checkEnvAtStartup()
}
