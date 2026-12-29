import { randomUUID } from 'node:crypto'
import { prisma } from '../config/prisma'
import { MovieIngestionService } from './movieIngestion.service'

const lockKey = 'movie_sync_worker_lease'

export type MovieSyncCatalogSource = 'recent' | 'single' | 'series' | 'animation'

/** A database lease works across runners and pooled PostgreSQL connections. */
export async function runScheduledMovieSync(
  targetSlug?: string,
  catalogSource: MovieSyncCatalogSource = 'recent',
) {
  const token = randomUUID()
  const acquired = await prisma.$queryRaw<Array<{ key: string }>>`
    INSERT INTO system_settings (key, value, updated_at)
    VALUES (${lockKey}, jsonb_build_object('token', ${token}::text,
      'expiresAt', (extract(epoch from now()) * 1000 + 540000)::bigint), now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
    WHERE (system_settings.value->>'expiresAt')::bigint < extract(epoch from now()) * 1000
    RETURNING key
  `
  if (acquired.length === 0) return { skipped: true, reason: 'already_running' }

  const startedAt = new Date().toISOString()
  try {
    // Refresh the newest updates frequently; keep expensive archive discovery manual.
    const result = targetSlug
      ? await MovieIngestionService.refreshMovieEpisodesBySlug(targetSlug)
      : await MovieIngestionService.runFullSync({
          includeKKPhimNew: catalogSource === 'recent',
          includeKKPhimTheatrical: false,
          includeKKPhimAnime: false,
          includeTMDBTheatrical: false,
          includeKKPhimSingle: catalogSource === 'single',
          includeKKPhimSeries: catalogSource === 'series',
          includeKKPhimAnimation: catalogSource === 'animation',
          maxItemsPerSource: catalogSource === 'recent' ? 24 : 12,
          pagesPerSource: 1,
          requirePersistence: true,
          triggeredBy: `github_actions_${catalogSource}`,
        })
    if (!result.success || result.totalProcessed === 0) {
      throw new Error('Movie source returned no usable updates; sync was not confirmed.')
    }
    await prisma.systemSetting.upsert({
      where: { key: 'movie_sync_worker_status' },
      create: { key: 'movie_sync_worker_status', value: { startedAt, ...result } },
      update: { value: { startedAt, ...result } },
    })
    return result
  } catch (error) {
    await prisma.systemSetting.upsert({
      where: { key: 'movie_sync_worker_status' },
      create: { key: 'movie_sync_worker_status', value: { startedAt, success: false } },
      update: { value: { startedAt, success: false } },
    })
    throw error
  } finally {
    // An expired owner's cleanup must never remove a newer runner's lease.
    await prisma.$executeRaw`
      DELETE FROM system_settings WHERE key = ${lockKey} AND value->>'token' = ${token}
    `
  }
}
