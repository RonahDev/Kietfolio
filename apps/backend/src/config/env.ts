import dotenv from 'dotenv'
import { applyPostgresSslMode } from './databaseUrl'

dotenv.config()

const rawDatabaseUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  `postgresql://${process.env.DB_USER || 'kietfolio_user'}:${process.env.DB_PASSWORD || 'kietfolio_secure_password_2026'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.DB_NAME || 'kietfolio_db'}?schema=public`

const dbSslMode = process.env.DB_SSL_MODE || 'verify-full'
const defaultDatabaseUrl = process.env.NODE_ENV === 'production'
  ? applyPostgresSslMode(rawDatabaseUrl, dbSslMode as 'verify-full' | 'disable')
  : rawDatabaseUrl

// Prisma reads DATABASE_URL directly, while the node-postgres pool uses config.databaseUrl.
// Normalize both before either client is constructed to prevent weaker legacy SSL modes.
process.env.DATABASE_URL = defaultDatabaseUrl

if (process.env.NODE_ENV === 'production') {
  process.env.POSTGRES_PRISMA_URL = defaultDatabaseUrl
  process.env.POSTGRES_URL = defaultDatabaseUrl
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS || '0', 10),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    secret: process.env.JWT_SECRET || 'kietfolio-secure-super-jwt-secret-key-2026',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'kietfolio_db',
    user: process.env.DB_USER || 'kietfolio_user',
    password: process.env.DB_PASSWORD || 'kietfolio_secure_password_2026',
    ssl: process.env.NODE_ENV === 'production' && dbSslMode === 'verify-full'
      ? { rejectUnauthorized: true }
      : false,
  },
  databaseUrl: defaultDatabaseUrl,
  session: {
    cookieName: process.env.SESSION_COOKIE_NAME || '__Host-kietfolio_admin_session',
    secret: process.env.SESSION_SECRET || 'kietfolio-admin-session-ultra-secret-2026',
    idleTimeoutMs: 60 * 60 * 1000, // 60 minutes
    absoluteTimeoutMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  admin: {
    email: (process.env.ADMIN_EMAIL || 'kietteve22102005@gmail.com').toLowerCase(),
    additionalEmails: (process.env.ADMIN_ADDITIONAL_EMAILS || 'kiet.maianh@gmail.com,admin@kietfolio.dev')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  },
  vnpay: {
    tmnCode: process.env.VNP_TMN_CODE || (process.env.NODE_ENV === 'production' ? '' : 'CGXZLS0Z'),
    hashSecret: process.env.VNP_HASH_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'XNBCJFAKAZQSGTARRLGCHVZWCIOIGSHN'),
    url: process.env.VNP_URL || (process.env.NODE_ENV === 'production' ? '' : 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
    returnUrl: process.env.VNP_RETURN_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'),
  },
  cinema: {
    tmdbApiKey: process.env.TMDB_API_KEY || '',
    tmdbBaseUrl: process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3',
    tmdbImageBaseUrl: process.env.TMDB_IMAGE_BASE_URL || 'https://image.tmdb.org/t/p',
    kkphimApiBaseUrl: process.env.KKPHIM_API_BASE_URL || 'https://phimapi.com',
    syncIntervalMinutes: parseInt(process.env.MOVIE_SYNC_INTERVAL_MINUTES || '60', 10),
    autoSyncEnabled: process.env.MOVIE_AUTO_SYNC_ENABLED !== 'false',
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
  },
  firebase: {
    webApiKey: process.env.FIREBASE_WEB_API_KEY || '',
  },
} as const

if (config.env === 'production') {
  // The standalone sync process never serves HTTP or issues account sessions.
  const worker = process.env.KIETFOLIO_PROCESS_ROLE === 'movie-sync'
  const required = worker ? ['DATABASE_URL'] : ['DATABASE_URL', 'CORS_ORIGIN', 'ADMIN_EMAIL', 'JWT_SECRET', 'SESSION_SECRET', 'VNP_RETURN_URL']
  const missing = required.filter((key) => !process.env[key]?.trim())
  const weakSecrets = (worker ? [] : ['JWT_SECRET', 'SESSION_SECRET', ...(process.env.VNP_HASH_SECRET ? ['VNP_HASH_SECRET'] : [])]).filter((key) => {
    const value = process.env[key] || ''
    return value.length < 32 || /kietfolio|secret|password|changeme|example/i.test(value)
  })
  if (missing.length || weakSecrets.length) {
    throw new Error(`Unsafe production configuration. Missing: ${missing.join(', ') || 'none'}; weak: ${weakSecrets.join(', ') || 'none'}`)
  }
  const vnpayValues = [process.env.VNP_TMN_CODE, process.env.VNP_HASH_SECRET, process.env.VNP_URL]
  if (vnpayValues.some(Boolean) && vnpayValues.some((value) => !value?.trim())) {
    throw new Error('Incomplete production VNPay configuration. Set VNP_TMN_CODE, VNP_HASH_SECRET, and VNP_URL together.')
  }
  if (config.vnpay.url) {
    const paymentUrl = new URL(config.vnpay.url)
    if (paymentUrl.protocol !== 'https:' || /sandbox\.vnpayment\.vn/i.test(paymentUrl.hostname)) {
      throw new Error('Production VNPay URL must be an HTTPS production endpoint, not the sandbox endpoint.')
    }
    const returnUrl = new URL(config.vnpay.returnUrl)
    if (returnUrl.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(returnUrl.hostname)) {
      throw new Error('Production VNPay return URL must be a public HTTPS URL.')
    }
  }
}

