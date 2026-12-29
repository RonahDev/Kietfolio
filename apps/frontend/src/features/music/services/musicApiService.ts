import { generateTheaterCoverDataUri } from './wavSynthEngine'
import type { MusicTrack } from '../types/music'

interface ITunesSearchItemDto {
  trackId?: number
  trackName?: string
  artistName?: string
  collectionName?: string
  primaryGenreName?: string
  trackTimeMillis?: number
  previewUrl?: string
  artworkUrl100?: string
  artworkUrl60?: string
  releaseDate?: string
}

interface ITunesRssEntryDto {
  id?: {
    attributes?: {
      'im:id'?: string
    }
  }
  'im:name'?: { label?: string }
  'im:artist'?: { label?: string }
  'im:collection'?: { 'im:name'?: { label?: string } }
  'im:image'?: Array<{ label?: string }>
  category?: { attributes?: { label?: string } }
  link?: Array<{
    attributes?: {
      rel?: string
      type?: string
      href?: string
      'im:assetType'?: string
    }
  }>
}

function upgradeItunesArtworkUrl(url?: string, title = 'Track', artist = 'Artist'): string {
  if (!url || typeof url !== 'string' || url.trim().length === 0) {
    return generateTheaterCoverDataUri(title, artist, 'gold')
  }
  return url.replace(/\/\d+x\d+bb(\.\w+)?$/i, '/600x600bb$1')
}

function inferSynthPreset(genre: string, artist: string): string {
  const g = genre.toLowerCase()
  const a = artist.toLowerCase()
  if (a.includes('tăng duy tân') || g.includes('dance') || g.includes('electronic')) {
    return 'vpop-upbeat'
  }
  if (a.includes('vũ.') || a.includes('đen') || g.includes('acoustic') || g.includes('folk')) {
    return 'vpop-acoustic'
  }
  if (g.includes('r&b') || g.includes('soul') || g.includes('hip-hop')) {
    return 'vpop-rnb'
  }
  if (g.includes('soundtrack') || g.includes('ballad')) {
    return 'vpop-ballad'
  }
  return 'vpop-pop'
}

export function normalizeItunesSearchItem(
  item: ITunesSearchItemDto,
  idPrefix = 'itunes_api'
): MusicTrack | null {
  if (!item.trackId || !item.trackName || !item.artistName) return null

  const title = item.trackName.trim()
  const artist = item.artistName.trim()
  const genre = item.primaryGenreName?.trim() || 'V-Pop'
  const durationSec =
    item.trackTimeMillis && item.trackTimeMillis > 0
      ? Math.max(30, Math.round(item.trackTimeMillis / 1000))
      : 210

  const releaseTs = item.releaseDate ? Date.parse(item.releaseDate) : Date.now()

  return {
    id: `${idPrefix}_${item.trackId}`,
    title,
    artist,
    album: item.collectionName?.trim() || `${title} - Single`,
    genre,
    duration: durationSec,
    format: item.previewUrl ? 'm4a' : 'synth-wav',
    sourceType: 'curated',
    audioUrl: item.previewUrl || undefined,
    synthPresetId: inferSynthPreset(genre, artist),
    movementLabel: 'Apple Music / iTunes Vietnam API',
    artworkUrl: upgradeItunesArtworkUrl(item.artworkUrl100 || item.artworkUrl60, title, artist),
    addedAt: Number.isNaN(releaseTs) ? Date.now() : releaseTs,
    playCount: 500,
  }
}

/**
 * Search songs dynamically via Apple iTunes Search API (Zero API key, CORS-friendly)
 */
export async function searchMusicViaApi(
  query: string,
  limit = 15,
  country = 'vn'
): Promise<MusicTrack[]> {
  const clean = query.trim()
  if (clean.length < 2) return []

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      clean
    )}&country=${country}&media=music&entity=song&limit=${limit}`
    const res = await fetch(url)
    if (!res.ok) return []

    const data = (await res.json()) as { results?: ITunesSearchItemDto[] }
    if (!Array.isArray(data.results)) return []

    const tracks: MusicTrack[] = []
    const seen = new Set<string>()
    for (const item of data.results) {
      const normalized = normalizeItunesSearchItem(item, 'itunes_search')
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id)
        tracks.push(normalized)
      }
    }
    return tracks
  } catch (err) {
    console.warn('[MusicApiService]: iTunes search failed:', err)
    return []
  }
}

async function fetchItunesRssChart(
  countryCode: string,
  limit: number,
  defaultGenre: string,
  defaultAlbum: string,
  badgeSuffix: string,
  idPrefix: string
): Promise<MusicTrack[]> {
  try {
    const safeLimit = Math.max(5, Math.min(50, limit))
    const url = `https://itunes.apple.com/${countryCode}/rss/topsongs/limit=${safeLimit}/json`
    const res = await fetch(url)
    if (!res.ok) return []

    const data = (await res.json()) as { feed?: { entry?: ITunesRssEntryDto[] } }
    const entries = data?.feed?.entry
    if (!Array.isArray(entries)) return []

    const tracks: MusicTrack[] = []
    const now = Date.now()

    entries.forEach((entry, index) => {
      const id = entry.id?.attributes?.['im:id']
      const title = entry['im:name']?.label?.trim()
      const artist = entry['im:artist']?.label?.trim()
      if (!id || !title || !artist) return

      const images = entry['im:image'] || []
      const bestImage = images[images.length - 1]?.label
      const previewLink = entry.link?.find(
        (l) => l.attributes?.['im:assetType'] === 'preview' || l.attributes?.rel === 'enclosure'
      )?.attributes?.href

      const genre = entry.category?.attributes?.label || defaultGenre

      tracks.push({
        id: `${idPrefix}_${id}`,
        title,
        artist,
        album: entry['im:collection']?.['im:name']?.label?.trim() || defaultAlbum,
        genre,
        duration: 215,
        format: previewLink ? 'm4a' : 'synth-wav',
        sourceType: 'curated',
        audioUrl: previewLink || undefined,
        synthPresetId: inferSynthPreset(genre, artist),
        movementLabel: `Top #${index + 1} ${badgeSuffix}`,
        artworkUrl: upgradeItunesArtworkUrl(bestImage, title, artist),
        addedAt: now - index * 60_000,
        playCount: Math.max(100, 1500 - index * 45),
      })
    })

    return tracks
  } catch (err) {
    console.warn(`[MusicApiService]: iTunes RSS fetch failed (${countryCode}):`, err)
    return []
  }
}

/**
 * Fetch Vietnam Top Songs live chart from Apple iTunes RSS API
 */
export async function fetchVietnamTopSongsApi(limit = 20): Promise<MusicTrack[]> {
  return fetchItunesRssChart(
    'vn',
    limit,
    'V-Pop Charts',
    'Vietnam Top Charts',
    'Vietnam Chart',
    'itunes_top'
  )
}

/**
 * Fetch Global / US Top Songs live chart from Apple iTunes RSS API
 */
export async function fetchGlobalTopSongsApi(limit = 15): Promise<MusicTrack[]> {
  return fetchItunesRssChart(
    'us',
    limit,
    'Global Pop / Charts',
    'Global Top Charts',
    'Global Chart',
    'itunes_global_top'
  )
}

/**
 * Fetch Trending V-Pop hits across top Vietnamese artists via iTunes Search API
 */
export async function fetchTrendingVpopApi(): Promise<MusicTrack[]> {
  const featuredQueries = [
    'V-Pop',
    'HIEUTHUHAI',
    'tlinh',
    'SOOBIN',
    'Bích Phương',
    'Sơn Tùng M-TP',
    'Hòa Minzy',
    'Mỹ Tâm',
    'Phan Mạnh Quỳnh',
    'Vũ.',
  ]
  try {
    const settled = await Promise.allSettled(
      featuredQueries.map((q) => searchMusicViaApi(q, 8, 'vn'))
    )
    const merged: MusicTrack[] = []
    const seen = new Set<string>()
    for (const res of settled) {
      if (res.status !== 'fulfilled') continue
      for (const track of res.value) {
        const key = `${track.title.toLowerCase()}_${track.artist.toLowerCase()}`
        if (!seen.has(key)) {
          seen.add(key)
          merged.push({
            ...track,
            id: track.id.replace('itunes_search_', 'itunes_vpop_'),
          })
        }
      }
    }
    return merged
  } catch {
    return []
  }
}
