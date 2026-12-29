import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import type { NormalizedMoviePayload } from './movieIngestion.service'

/** Batch episode metadata and sources inside the caller's movie transaction. */
export async function persistMovieEpisodes(
  tx: Prisma.TransactionClient,
  movieId: string,
  episodes: NonNullable<NormalizedMoviePayload['episodes']>,
) {
  if (!episodes.length) return
  // Providers may return multiple servers for the same numbered episode.
  const unique = new Map(episodes.map((episode) => [episode.episodeNumber, episode]))
  const rows = [...unique.values()].map((episode) => Prisma.sql`(
    ${randomUUID()}, ${movieId}, ${episode.episodeNumber}, ${episode.name}, ${episode.slug}
  )`)
  const saved = await tx.$queryRaw<Array<{ id: string; episode_number: number }>>(Prisma.sql`
    INSERT INTO episodes (id, movie_id, episode_number, name, slug)
    VALUES ${Prisma.join(rows)}
    ON CONFLICT (movie_id, episode_number) DO UPDATE
    SET name = EXCLUDED.name, slug = EXCLUDED.slug
    RETURNING id, episode_number
  `)
  const ids = new Map(saved.map((episode) => [episode.episode_number, episode.id]))
  const existing = await tx.episodeSource.findMany({
    where: { episodeId: { in: saved.map((episode) => episode.id) } },
    select: { episodeId: true, videoUrl: true },
  })
  const seen = new Set(existing.map((source) => JSON.stringify([source.episodeId, source.videoUrl])))
  const sources: Prisma.EpisodeSourceCreateManyInput[] = []
  for (const episode of episodes) {
    const episodeId = ids.get(episode.episodeNumber)
    if (!episodeId || !episode.linkM3u8) continue
    const key = JSON.stringify([episodeId, episode.linkM3u8])
    if (seen.has(key)) continue
    seen.add(key)
    sources.push({ episodeId, videoUrl: episode.linkM3u8,
      serverName: episode.serverName || 'VIP Server', quality: '4K', status: 'active' })
  }
  if (sources.length) await tx.episodeSource.createMany({ data: sources })
}
