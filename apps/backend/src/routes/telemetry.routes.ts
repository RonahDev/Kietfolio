import { Router } from 'express'
import { TelemetryController } from '../controllers/telemetry.controller'
import { sessionAuth } from '../middlewares/sessionAuth.middleware'
import { csrfProtection } from '../middlewares/csrfProtection.middleware'

export const telemetryRouter = Router()

// Public route for clients/users to submit runtime error reports
telemetryRouter.post('/errors', TelemetryController.recordClientError)

// Query recorded error logs (accessible to verify system status or admin)
telemetryRouter.get('/errors', sessionAuth, TelemetryController.getLogs)

// Clear recorded error logs (strictly restricted to Admin)
telemetryRouter.delete('/errors', sessionAuth, csrfProtection, TelemetryController.clearLogs)
