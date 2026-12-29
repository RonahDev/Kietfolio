import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '@prisma/client'
import { persistMovieEpisodes } from '../services/movieEpisodePersistence.service'

describe('Batch episode persistence', () => {
  function transaction(saved: Array<{ id: string; episode_number: number }>, existing: Array<{ episodeId: string; videoUrl: string }> = []) {
    return { $queryRaw: vi.fn().mockResolvedValue(saved), episodeSource: {
      findMany: vi.fn().mockResolvedValue(existing), createMany: vi.fn().mockResolvedValue({ count: 1 }),
    } }
  }

  it('uses three bulk queries for 100 episodes rather than per-episode writes', async () => {
    const episodes = Array.from({ length: 100 }, (_, index) => ({
      episodeNumber: index + 1, name: `Episode ${index + 1}`, slug: `episode-${index + 1}`,
      linkM3u8: `https://example.com/${index + 1}.m3u8`,
    }))
    const tx = transaction(episodes.map((episode) => ({ id: String(episode.episodeNumber), episode_number: episode.episodeNumber })))
    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', episodes)
    expect(tx.$queryRaw).toHaveBeenCalledOnce()
    expect(tx.episodeSource.findMany).toHaveBeenCalledOnce()
    expect(tx.episodeSource.createMany).toHaveBeenCalledOnce()
    expect(tx.episodeSource.createMany.mock.calls[0][0].data).toHaveLength(100)
  })

  it('preserves multiple servers and deduplicates repeated or existing streams', async () => {
    const base = { episodeNumber: 1, name: 'Episode 1', slug: 'episode-1' }
    const tx = transaction([{ id: 'episode-id', episode_number: 1 }], [{ episodeId: 'episode-id', videoUrl: 'https://example.com/a.m3u8' }])
    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', [
      { ...base, linkM3u8: 'https://example.com/a.m3u8' },
      { ...base, linkM3u8: 'https://example.com/b.m3u8' },
      { ...base, linkM3u8: 'https://example.com/b.m3u8' },
    ])
    expect(tx.episodeSource.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ episodeId: 'episode-id', videoUrl: 'https://example.com/b.m3u8' }),
    ])
    const sql = tx.$queryRaw.mock.calls[0][0]
    expect(sql.values.filter((value: unknown) => value === 'movie-id')).toHaveLength(1)
  })

  it('does no writes for an empty episode list', async () => {
    const tx = transaction([])
    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', [])
    expect(tx.$queryRaw).not.toHaveBeenCalled()
  })
})
