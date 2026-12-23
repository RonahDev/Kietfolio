export type PostgresSslMode = 'verify-full' | 'disable'

/** Apply an explicit PostgreSQL transport mode to a connection string. */
export function applyPostgresSslMode(databaseUrl: string, sslMode: PostgresSslMode = 'verify-full'): string {
  const parsed = new URL(databaseUrl)
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol.')
  }

  if (sslMode !== 'verify-full' && sslMode !== 'disable') {
    throw new Error('DB_SSL_MODE must be either verify-full or disable.')
  }

  parsed.searchParams.set('sslmode', sslMode)
  return parsed.toString()
}

/** Managed production databases use certificate-verified TLS by default. */
export function enforceVerifiedPostgresSslMode(databaseUrl: string): string {
  return applyPostgresSslMode(databaseUrl, 'verify-full')
}
