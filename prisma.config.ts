// Prisma CLI settings: where the schema and migrations live, how to seed, and the database URL.
// Prisma 7 no longer reads .env itself, so dotenv loads it here.
import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // `node --import tsx` rather than the `tsx` command: Prisma runs this through the shell, and the
    // tsx command is only on the PATH inside `npm run`. Node finds tsx in node_modules either way.
    seed: 'node --import tsx prisma/seed.ts',
  },
  datasource: {
    // Not `env('DATABASE_URL')`: that throws while loading this file when the variable is
    // missing, which would break `npm install` (its postinstall runs `prisma generate`, which
    // needs no database) on a fresh copy before `npm run setup` has written .env. Commands
    // that do need the database still stop with a clear error.
    url: process.env.DATABASE_URL,
  },
})
