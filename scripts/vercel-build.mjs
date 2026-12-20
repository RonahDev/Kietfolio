import { spawnSync } from 'node:child_process'

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function run(args) {
  const result = spawnSync(npm, args, { stdio: 'inherit', shell: process.platform === 'win32' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run(['run', 'build:types'])
run(['--prefix', 'apps/backend', 'run', 'prisma:generate'])
run(['run', 'build:backend'])
run(['run', 'build:frontend'])

if (process.env.VERCEL_ENV === 'production') {
  const migrationUrl = process.env.DATABASE_URL
    || process.env.DATABASE_URL_UNPOOLED
    || process.env.POSTGRES_URL_NON_POOLING
    || process.env.POSTGRES_PRISMA_URL
    || process.env.POSTGRES_URL
  if (!migrationUrl) throw new Error('A production Postgres environment variable is required for migrations.')
  const result = spawnSync(npm, ['--prefix', 'apps/backend', 'run', 'prisma:migrate:deploy'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: migrationUrl },
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
