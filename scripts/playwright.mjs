// Runs the project's own Playwright CLI with its browsers kept in .cache/ms-playwright.
// Usage: node scripts/playwright.mjs <test|install|…> [args…]
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const playwrightCli = fileURLToPath(
  new URL('../node_modules/@playwright/test/cli.js', import.meta.url),
)
const browsersPath = fileURLToPath(new URL('../.cache/ms-playwright', import.meta.url))

const child = spawn(process.execPath, [playwrightCli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: browsersPath,
    NODE_DISABLE_COMPILE_CACHE: '1',
    CHECKPOINT_DISABLE: '1',
  },
})

// Ctrl+C reaches Playwright directly; wait for it to shut down, then exit with its code.
process.on('SIGINT', () => {})
child.on('exit', (code) => process.exit(code ?? 1))
