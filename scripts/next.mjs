// Runs the project's own Next.js CLI with telemetry switched off, and nothing cached outside
// this folder. Usage: node scripts/next.mjs <build|start|…> [args…]
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const nextCli = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url))

const child = spawn(process.execPath, [nextCli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: '1',
    NODE_DISABLE_COMPILE_CACHE: '1',
    CHECKPOINT_DISABLE: '1',
  },
})

// Ctrl+C reaches Next.js directly; wait for it to shut down, then exit with its code.
process.on('SIGINT', () => {})
child.on('exit', (code) => process.exit(code ?? 1))
