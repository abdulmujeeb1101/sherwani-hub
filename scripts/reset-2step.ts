// For whoever runs the server: switches off one staff member's 2-step sign-in codes (for example the
// only owner, who lost their phone) and signs them out. They set the codes up again at next sign-in.
// Usage: npm run staff:reset-2step -- owner@example.com
import { db } from '@/lib/db'
import { resetTwoStepFromServer } from '@/lib/data/admin-staff'

async function main() {
  const email = process.argv[2]
  if (!email) {
    console.error('Usage: npm run staff:reset-2step -- <staff email>')
    process.exitCode = 1
    return
  }
  const result = await resetTwoStepFromServer(email)
  if (result.ok) {
    console.log(`2-step sign-in is switched off for ${result.name} (${email}), and they are signed out.`)
    console.log('They will set it up again the next time they sign in.')
  } else {
    console.error(`No staff account has the email ${email}.`)
    process.exitCode = 1
  }
}

void main().finally(() => db.$disconnect())
