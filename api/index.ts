import { Request, Response } from 'express'
import { app } from '../apps/backend/src/app'
import { bootstrapAdminAccount } from '../apps/backend/src/db/bootstrapAdmin'

let bootstrap: Promise<void> | undefined

export default async function handler(req: Request, res: Response) {
  bootstrap ??= bootstrapAdminAccount()
  try {
    await bootstrap
  } catch {
    bootstrap = undefined
    res.status(503).json({ success: false, error: 'Database initialization is unavailable.' })
    return
  }
  app(req, res, () => undefined)
}
