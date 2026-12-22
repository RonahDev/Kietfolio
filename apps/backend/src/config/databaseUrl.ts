/** Ensure production PostgreSQL connections verify the server certificate. */
export function enforceVerifiedPostgresSslMode(databaseUrl: string): string {
  const parsed = new URL(databaseUrl)
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol.')
  }

  parsed.searchParams.set('sslmode', 'verify-full')
  return parsed.toString()
}
