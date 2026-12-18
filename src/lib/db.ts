import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

// Outside production, keep one client on globalThis so dev hot reloads don't open new pools.
const globalForDb = globalThis as typeof globalThis & { db?: PrismaClient }

/** The app's database client (PostgreSQL through the `pg` driver adapter). */
export const db =
  globalForDb.db ??
  new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })

if (process.env.NODE_ENV !== 'production') globalForDb.db = db
