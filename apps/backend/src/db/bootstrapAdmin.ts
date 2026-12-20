import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from '../config/prisma'
import { config } from '../config/env'

/** Creates the first production administrator once, without resetting existing credentials. */
export async function bootstrapAdminAccount(): Promise<void> {
  if (config.env !== 'production') return

  const existing = await prisma.user.findUnique({ where: { email: config.admin.email } })
  if (existing) return

  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD
  if (!password || password.length < 20) {
    throw new Error('Set BOOTSTRAP_ADMIN_PASSWORD (20+ characters) for the first production startup.')
  }
  try {
    await prisma.user.upsert({
      where: { email: config.admin.email },
      update: {},
      create: {
        id: `usr-${crypto.randomUUID()}`,
        email: config.admin.email,
        passwordHash: await bcrypt.hash(password, 12),
        displayName: config.admin.email.split('@')[0],
        role: 'super_admin',
        status: 'active',
        provider: 'password',
      },
    })
  } catch (error) {
    // Concurrent cold starts can race after both observe that the admin is absent.
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') return
    throw error
  }
}
