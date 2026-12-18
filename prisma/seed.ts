// `npx prisma db seed` (and `npm run setup`) run this. It fills the sample data and, for staff
// accounts created now, prints the new passwords and saves them in .env as DEMO_*_PASSWORD.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { db } from '@/lib/db'
import { seed } from './seed-data'

const ENV_KEY = { OWNER: 'DEMO_OWNER_PASSWORD', SALES: 'DEMO_SALES_PASSWORD', TAILOR: 'DEMO_TAILOR_PASSWORD' } as const

async function main() {
  const created: { email: string; password: string; role: keyof typeof ENV_KEY }[] = []
  await seed(db, {
    onStaffCreated: (email, password, role) => created.push({ email, password, role }),
    log: (m) => console.log(`seed: ${m}`),
  })

  if (created.length) {
    const envPath = path.join(process.cwd(), '.env')
    const current = existsSync(envPath) ? readFileSync(envPath, 'utf8') : ''
    const lines = created
      .filter((c) => !new RegExp(`^${ENV_KEY[c.role]}=`, 'm').test(current))
      .map((c) => `${ENV_KEY[c.role]}=${c.password}`)
    if (lines.length) {
      appendFileSync(envPath, `\n# Demo staff passwords (made by the seed). Change them before going live.\n${lines.join('\n')}\n`)
    }
    console.log('\nDemo staff accounts (sign in at /admin/login):')
    for (const c of created) console.log(`  ${c.role.padEnd(6)} ${c.email}  password: ${c.password}`)
    console.log('These passwords are also saved in .env.\n')
  }
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await db.$disconnect()
    process.exit(1)
  })
