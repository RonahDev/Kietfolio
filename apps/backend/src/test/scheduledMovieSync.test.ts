import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../config/prisma'
import { MovieIngestionService, type NormalizedMoviePayload } from '../services/movieIngestion.service'
import { runScheduledMovieSync } from '../services/scheduledMovieSync.service'

describe('Scheduled production movie sync', () => {
  const result = { success: true, totalProcessed: 2, newInserted: 1, updated: 1,
    errors: [], durationMs: 10, timestamp: '2026-12-29T00:00:00Z', sources: ['movies'] }

  beforeEach(() => {
    vi.spyOn(prisma, '$queryRaw').mockResolvedValue([{ key: 'lease' }])
    vi.spyOn(prisma, '$executeRaw').mockResolvedValue(1)
    vi.spyOn(prisma.systemSetting, 'upsert').mockResolvedValue({} as never)
    vi.spyOn(MovieIngestionService, 'runFullSync').mockResolvedValue(result)
  })
  afterEach(() => vi.restoreAllMocks())

  it('skips another active runner without fetching or deleting its lease', async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValue([])
    expect(await runScheduledMovieSync()).toEqual({ skipped: true, reason: 'already_running' })
    expect(MovieIngestionService.runFullSync).not.toHaveBeenCalled()
    expect(prisma.$executeRaw).not.toHaveBeenCalled()
  })

  it('persists telemetry and only releases its own lease after success', async () => {
    expect(await runScheduledMovieSync()).toEqual(result)
    expect(MovieIngestionService.runFullSync).toHaveBeenCalledWith(expect.objectContaining({
      requirePersistence: true, maxItemsPerSource: 24, pagesPerSource: 1,
    }))
    expect(prisma.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: { value: expect.objectContaining({ success: true, totalProcessed: 2 }) },
    }))
    const acquireToken = vi.mocked(prisma.$queryRaw).mock.calls[0][2]
    expect(vi.mocked(prisma.$executeRaw).mock.calls[0][2]).toBe(acquireToken)
  })

  it('refreshes a requested provider slug under the same database lease', async () => {
    vi.spyOn(MovieIngestionService, 'refreshMovieEpisodesBySlug').mockResolvedValue(result)
    expect(await runScheduledMovieSync('dau-pha-thuong-khung-phan-5')).toEqual(result)
    expect(MovieIngestionService.refreshMovieEpisodesBySlug).toHaveBeenCalledWith('dau-pha-thuong-khung-phan-5')
    expect(MovieIngestionService.runFullSync).not.toHaveBeenCalled()
    expect(prisma.$executeRaw).toHaveBeenCalledOnce()
  })

  it('reports empty upstream responses as failures, releasing the lease', async () => {
    vi.mocked(MovieIngestionService.runFullSync).mockResolvedValue({ ...result, totalProcessed: 0 })
    await expect(runScheduledMovieSync()).rejects.toThrow('no usable updates')
    expect(prisma.$executeRaw).toHaveBeenCalledOnce()
    expect(prisma.systemSetting.upsert).toHaveBeenCalledWith(expect.objectContaining({
      update: { value: expect.objectContaining({ success: false }) },
    }))
  })

  it('releases the lease and fails when database persistence fails', async () => {
    vi.mocked(MovieIngestionService.runFullSync).mockRejectedValue(new Error('write failed'))
    await expect(runScheduledMovieSync()).rejects.toThrow('write failed')
    expect(prisma.$executeRaw).toHaveBeenCalledOnce()
  })

  it('never fetches when the lease database is unavailable', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error('offline'))
    await expect(runScheduledMovieSync()).rejects.toThrow('offline')
    expect(MovieIngestionService.runFullSync).not.toHaveBeenCalled()
  })

  it('does not report an in-memory fallback as a durable write', async () => {
    vi.spyOn(prisma, '$transaction').mockRejectedValue(new Error('offline'))
    await expect(MovieIngestionService.upsertMovie({ slug: 'strict-worker-test' } as NormalizedMoviePayload, true))
      .rejects.toThrow('offline')
    expect(MovieIngestionService.getInMemoryCatalog().some((movie) => movie.slug === 'strict-worker-test')).toBe(false)
  })
})
