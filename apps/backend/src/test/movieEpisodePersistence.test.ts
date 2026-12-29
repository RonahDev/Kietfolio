import { describe, expect, it, vi } from 'vitest'
import type { Prisma } from '@prisma/client'
import { persistMovieEpisodes } from '../services/movieEpisodePersistence.service'

describe('Batch episode persistence', () => {
  function transaction(saved: Array<{ id: string; episode_number: number }>, existing: Array<{
    id?: string; episodeId: string; serverName?: string; videoUrl: string
  }> = []) {
    return { $queryRaw: vi.fn().mockResolvedValue(saved), episodeSource: {
      findMany: vi.fn().mockResolvedValue(existing),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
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
    const tx = transaction([{ id: 'episode-id', episode_number: 1 }], [
      { id: 'existing-a', episodeId: 'episode-id', serverName: 'VIP Server', videoUrl: 'https://example.com/a.m3u8' },
    ])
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

  it('keeps grouped tracks separate and removes stale provider streams left on single episodes', async () => {
    const tx = transaction([
      { id: 'episode-1', episode_number: 1 },
      { id: 'episode-group', episode_number: 1010005 },
    ], [
      { id: 'stale-dub', episodeId: 'episode-1', serverName: 'Thuyết Minh', videoUrl: 'https://example.com/group-1-5.m3u8' },
      { id: 'manual', episodeId: 'episode-1', serverName: 'Admin source', videoUrl: 'https://example.com/manual.m3u8' },
    ])

    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', [
      { episodeNumber: 1, name: 'Tập 01', slug: 'tap-01', linkM3u8: 'https://example.com/vietsub-1.m3u8', serverName: 'Vietsub' },
      { episodeNumber: 1010005, name: 'Tập 01-05', slug: 'tap-01-05', linkM3u8: 'https://example.com/group-1-5.m3u8', serverName: 'Thuyết Minh' },
    ])

    expect(tx.episodeSource.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['stale-dub'] } } })
    expect(tx.episodeSource.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ episodeId: 'episode-1', serverName: 'Vietsub', videoUrl: 'https://example.com/vietsub-1.m3u8' }),
      expect.objectContaining({ episodeId: 'episode-group', serverName: 'Thuyết Minh', videoUrl: 'https://example.com/group-1-5.m3u8' }),
    ])
  })

  it('removes provider streams for episodes missing from a newer provider response', async () => {
    const tx = transaction([{ id: 'current-episode', episode_number: 1 }], [
      { id: 'stale-provider-source', episodeId: 'removed-episode', serverName: 'Vietsub', videoUrl: 'https://example.com/old-episode.m3u8' },
      { id: 'manual-source', episodeId: 'removed-episode', serverName: 'Admin source', videoUrl: 'https://example.com/manual.m3u8' },
    ])

    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', [
      { episodeNumber: 1, name: 'Tập 01', slug: 'tap-01', linkM3u8: 'https://example.com/current.m3u8', serverName: 'Vietsub' },
    ])

    expect(tx.episodeSource.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { episode: { movieId: 'movie-id' } },
    }))
    expect(tx.episodeSource.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['stale-provider-source'] } },
    })
  })

  it('does no writes for an empty episode list', async () => {
    const tx = transaction([])
    await persistMovieEpisodes(tx as unknown as Prisma.TransactionClient, 'movie-id', [])
    expect(tx.$queryRaw).not.toHaveBeenCalled()
  })
})
