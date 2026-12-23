import { describe, expect, it } from 'vitest'
import { applyPostgresSslMode, enforceVerifiedPostgresSslMode } from '../config/databaseUrl'

describe('production PostgreSQL URL SSL mode', () => {
  it('upgrades legacy require mode to certificate-verified TLS', () => {
    const result = enforceVerifiedPostgresSslMode(
      'postgresql://db-user:db-pass@db.example.test:5432/kietfolio?sslmode=require&schema=public'
    )
    const parsed = new URL(result)

    expect(parsed.searchParams.get('sslmode')).toBe('verify-full')
    expect(parsed.searchParams.get('schema')).toBe('public')
  })

  it('adds verified TLS when no SSL mode was specified', () => {
    const result = enforceVerifiedPostgresSslMode('postgres://db-user:db-pass@db.example.test/kietfolio')

    expect(new URL(result).searchParams.get('sslmode')).toBe('verify-full')
  })

  it('rejects non-PostgreSQL connection strings', () => {
    expect(() => enforceVerifiedPostgresSslMode('https://db.example.test')).toThrow(/PostgreSQL protocol/i)
  })

  it('allows explicit TLS disable only when configured for an internal Compose database', () => {
    const result = applyPostgresSslMode(
      'postgresql://db-user:db-pass@db:5432/kietfolio?sslmode=verify-full',
      'disable'
    )

    expect(new URL(result).searchParams.get('sslmode')).toBe('disable')
  })

  it('rejects unsupported SSL modes', () => {
    expect(() => applyPostgresSslMode(
      'postgresql://db-user:db-pass@db/kietfolio',
      'allow' as 'verify-full'
    )).toThrow(/DB_SSL_MODE/i)
  })
})
