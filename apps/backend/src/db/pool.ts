import { Pool } from 'pg'
import { config } from '../config/env'

export const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.db.ssl || undefined,
  min: process.env.VERCEL ? 0 : 2,
  max: process.env.VERCEL ? 5 : 20,
  idleTimeoutMillis: process.env.VERCEL ? 10000 : 30000,
  connectionTimeoutMillis: 3000, // Fast-fail connection timeout
  statement_timeout: 4000, // Fast-fail runaway SQL statements after 4s to prevent pool starvation
  query_timeout: 4000, // Node-pg query timeout limit
  allowExitOnIdle: true, // Allow Node process to gracefully exit when no queries pending
})

pool.on('error', (err) => {
  // eslint-disable-next-line no-console
  console.error('[Database Pool Error]: Unexpected error on idle client', err)
})

export async function testDbConnection(): Promise<boolean> {
  try {
    const client = await pool.connect()
    try {
      await client.query('SELECT 1')
      return true
    } finally {
      client.release()
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('[Database Connection]: PostgreSQL connection unavailable.', (error as Error).message)
    return false
  }
}
