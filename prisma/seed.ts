// `npx prisma db seed` (and `npm run setup`, on a new database only) run this. It fills the sample
// data and, for staff accounts created now, prints the new passwords and saves them in .env as
// DEMO_*_PASSWORD. It refuses once the shop has removed its sample content, and never overwrites
// styles, fabrics or coupons the shop has made its own.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { db } from '@/lib/db'
import { sampleContentRemoved, seed } from './seed-data'

const ENV_KEY = { OWNER: 'DEMO_OWNER_PASSWORD', SALES: 'DEMO_SALES_PASSWORD', TAILOR: 'DEMO_TAILOR_PASSWORD' } as const

async function main() {
  // Once the owner has removed the sample content, it must never come back on its own.
  if (await sampleContentRemoved(db)) {
    console.error('seed: this shop has removed its sample content, so the seed will not add it back. Nothing was changed.')
    process.exitCode = 1
    return
  }
  const created: { email: string; password: string; role: keyof typeof ENV_KEY }[] = []
  await seed(db, {
    onStaffCreated: (email, password, role) => created.push({ email, password, role }),
    log: (m) => console.log(`seed: ${m}`),
    // Styles, fabrics and coupons the shop edited stay as they are.
    keepShopEdits: true,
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
