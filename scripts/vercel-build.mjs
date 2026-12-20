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
  run(['--prefix', 'apps/backend', 'run', 'prisma:migrate:deploy'])
}
