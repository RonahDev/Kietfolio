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
  // Keep the first server's canonical label, while attaching every server stream
  // below. Grouped entries use their own stable episode number from ingestion.
  const unique = new Map<number, (typeof episodes)[number]>()
  for (const episode of episodes) {
    if (!unique.has(episode.episodeNumber)) unique.set(episode.episodeNumber, episode)
  }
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
    select: { id: true, episodeId: true, serverName: true, videoUrl: true },
  })
  const managedServerNames = new Set<string>()
  const incomingKeys = new Set<string>()
  for (const episode of episodes) {
    if (!episode.linkM3u8) continue
    const serverName = episode.serverName || 'VIP Server'
    managedServerNames.add(serverName)
    const episodeId = ids.get(episode.episodeNumber)
    if (episodeId) incomingKeys.add(JSON.stringify([episodeId, serverName, episode.linkM3u8]))
  }

  // Reconcile provider-managed servers so grouped source entries from older syncs
  // do not remain attached to unrelated single episodes. Other server names stay intact.
  const staleSourceIds = existing
    .filter((source) => managedServerNames.has(source.serverName)
      && !incomingKeys.has(JSON.stringify([source.episodeId, source.serverName, source.videoUrl])))
    .map((source) => source.id)
  if (staleSourceIds.length) {
    await tx.episodeSource.deleteMany({ where: { id: { in: staleSourceIds } } })
  }

  const seen = new Set(existing
    .filter((source) => !staleSourceIds.includes(source.id))
    .map((source) => JSON.stringify([source.episodeId, source.serverName, source.videoUrl])))
  const sources: Prisma.EpisodeSourceCreateManyInput[] = []
  for (const episode of episodes) {
    const episodeId = ids.get(episode.episodeNumber)
    if (!episodeId || !episode.linkM3u8) continue
    const serverName = episode.serverName || 'VIP Server'
    const key = JSON.stringify([episodeId, serverName, episode.linkM3u8])
    if (seen.has(key)) continue
    seen.add(key)
    sources.push({ episodeId, videoUrl: episode.linkM3u8,
      serverName, quality: '4K', status: 'active' })
  }
  if (sources.length) await tx.episodeSource.createMany({ data: sources })
}
