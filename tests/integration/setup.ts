// Runs before each integration test file, before it imports any app code: point the app at the
// test database (rebuilt by global-setup.ts), never the dev one, and keep uploaded test files out of
// the shop's real storage folder.
import path from 'node:path'

const testUrl = process.env.TEST_DATABASE_URL
if (!testUrl) throw new Error('TEST_DATABASE_URL is not set. Run `npm run setup` first.')
process.env.DATABASE_URL = testUrl
process.env.STORAGE_DIR = path.join(process.cwd(), '.cache', 'test-storage')

export {}
