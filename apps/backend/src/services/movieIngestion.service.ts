import { prisma } from '../config/prisma'
import { config } from '../config/env'
import { inMemoryCache } from '../resilience/inMemoryCache'
import { AuditLogService } from './auditLog.service'
import { persistMovieEpisodes } from './movieEpisodePersistence.service'

export interface NormalizedMoviePayload {
  titleVi: string
  titleOrigin?: string
  slug: string
  type: 'movie' | 'tv_series'
  synopsis?: string
  posterUrl: string
  backdropUrl: string
  trailerUrl?: string
  youtubeKey?: string
  videoStreamUrl?: string
  streamSource: 'hls' | 'youtube' | 'kkphim'
  releaseYear: number
  duration?: string
  rating: number
  ageRating: string
  quality: string
  audio: string
  director?: string
  castData?: Array<{ name: string; role: string; avatarUrl?: string }>
  tmdbId?: number
  status: 'published' | 'draft' | 'hidden'
  isTheatrical: boolean
  isFeatured: boolean
  genreIds: string[]
  categoryIds?: string[]
  episodes?: Array<{
    name: string
    slug: string
    linkM3u8?: string
    linkEmbed?: string
    serverName?: string
    episodeNumber: number
  }>
}

export interface SyncResult {
  success: boolean
  totalProcessed: number
  newInserted: number
  updated: number
  errors: string[]
  durationMs: number
  timestamp: string
  sources: string[]
}

export interface SyncOptions {
  includeKKPhimNew?: boolean
  includeKKPhimTheatrical?: boolean
  includeKKPhimAnime?: boolean
  includeTMDBTheatrical?: boolean
  includeKKPhimSingle?: boolean
  includeKKPhimSeries?: boolean
  includeKKPhimAnimation?: boolean
  maxItemsPerSource?: number
  pagesPerSource?: number
  triggeredBy?: string
  requirePersistence?: boolean
}

/** Keep grouped provider entries (for example, dubbed episodes 01–05) distinct
 * from canonical single episodes while retaining a deterministic database key. */
export function getProviderEpisodeNumber(name: string, slug: string, fallbackIndex: number): number {
  const labels = [name, slug.replace(/[-_]+/g, ' ')]
  for (const label of labels) {
    const range = label.match(/(?:tập|episode|ep)\s*0*(\d{1,4})\s*[-–~]\s*0*(\d{1,4})/i)
      ?? label.match(/^\s*0*(\d{1,4})\s*[-–~]\s*0*(\d{1,4})\s*$/)
    if (range) return 1_000_000 + Number(range[1]) * 10_000 + Number(range[2])

    const single = label.match(/(?:tập|episode|ep)\s*0*(\d{1,4})/i)
      ?? label.match(/^\s*0*(\d{1,4})\s*$/)
    if (single) return Number(single[1])
  }
  return fallbackIndex + 1
}

const TMDB_GENRES_MAP: Record<number, string> = {
  28: 'action',
  12: 'adventure',
  16: 'animation',
  35: 'comedy',
  80: 'action',
  99: 'logistics',
  18: 'drama',
  10751: 'family',
  14: 'adventure',
  36: 'history',
  27: 'horror',
  10402: 'music',
  9648: 'mystery',
  10749: 'romance',
  878: 'sci-fi',
  10770: 'drama',
  53: 'action',
  10752: 'history',
  37: 'action',
}

export class MovieIngestionService {
  private static inMemoryMoviesStore = new Map<string, NormalizedMoviePayload>()

  /**
   * Helper to execute HTTP GET with timeout and resilient retry
   */
  private static async fetchJson<T>(url: string, timeoutMs = 8000, maxRetries = 2): Promise<T | null> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Kietfolio-Cinema-Bot/2.0 (Automated Movie Ingestion Engine)',
            Accept: 'application/json',
          },
        })
        if (!res.ok) {
          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)))
            continue
          }
          return null
        }
        return (await res.json()) as T
      } catch {
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)))
          continue
        }
        return null
      } finally {
        clearTimeout(timer)
      }
    }
    return null
  }

  /**
   * Fetch detail and stream playlist from KKPhim
   */
  public static async fetchKKPhimDetail(slug: string): Promise<{
    synopsis?: string
    videoStreamUrl?: string
    episodes?: NormalizedMoviePayload['episodes']
    director?: string
    castData?: Array<{ name: string; role: string }>
    genres?: string[]
  } | null> {
    try {
      const url = `${config.cinema.kkphimApiBaseUrl}/phim/${encodeURIComponent(slug)}`
      const data = await this.fetchJson<any>(url)
      if (!data || !data.movie) return null

      const m = data.movie
      const rawEpisodes = data.episodes || []
      const episodeList: NormalizedMoviePayload['episodes'] = []

      let primaryStreamUrl = ''

      for (const server of rawEpisodes) {
        const sName = server.server_name || 'VIP Server'
        const sData = Array.isArray(server.server_data) ? server.server_data : []
        sData.forEach((ep: any, idx: number) => {
          const name = typeof ep.name === 'string' && ep.name.trim()
            ? ep.name.trim()
            : `Tập ${idx + 1}`
          const episodeSlug = typeof ep.slug === 'string' && ep.slug.trim()
            ? ep.slug.trim()
            : `tap-${idx + 1}`
          if (!primaryStreamUrl && ep.link_m3u8) {
            primaryStreamUrl = ep.link_m3u8
          }
          episodeList.push({
            name,
            slug: episodeSlug,
            linkM3u8: ep.link_m3u8 || undefined,
            linkEmbed: ep.link_embed || undefined,
            serverName: sName,
            episodeNumber: getProviderEpisodeNumber(name, episodeSlug, idx),
          })
        })
      }

      const genres = Array.isArray(m.category)
        ? m.category.map((c: any) => c.slug).filter(Boolean)
        : []

      const castData = Array.isArray(m.actor)
        ? m.actor.slice(0, 6).map((name: string) => ({ name, role: 'Diễn viên' }))
        : []

      return {
        synopsis: m.content ? m.content.replace(/<[^>]*>?/gm, '').trim() : undefined,
        videoStreamUrl: primaryStreamUrl || undefined,
        episodes: episodeList,
        director: Array.isArray(m.director) ? m.director.join(', ') : m.director || undefined,
        castData,
        genres,
      }
    } catch (err) {
      console.warn(`[MovieIngestionService]: Error fetching KKPhim detail for ${slug}:`, err)
      return null
    }
  }

  /**
   * Enterprise Media Sanitizer: Overrides corrupted third-party hashes & wraps with Cloudflare Edge CDN wsrv.nl
   */
  public static sanitizeKkphimMedia(slug: string, rawPoster?: string, rawThumb?: string): { posterUrl: string; backdropUrl: string } {
    let posterUrl = rawPoster?.startsWith('http')
      ? rawPoster
      : `https://phimimg.com/${rawPoster ? String(rawPoster).replace(/^\/+/, '') : ''}`
    let backdropUrl = rawThumb?.startsWith('http')
      ? rawThumb
      : `https://phimimg.com/${rawThumb ? String(rawThumb).replace(/^\/+/, '') : ''}`

    if (slug === 'doraemon-nobita-va-ban-giao-huong-dia-cau' || posterUrl.includes('3b5ed51c') || backdropUrl.includes('0514f6d0') || backdropUrl.includes('0514f6f2')) {
      posterUrl = 'https://wsrv.nl/?url=image.tmdb.org/t/p/w780/1W5Kg4K27U3dx9Kxb8DaE6WFLHI.jpg&output=webp'
      backdropUrl = 'https://i.ytimg.com/vi/ikwvgoYK0-M/maxresdefault.jpg'
    } else if (slug === 'doraemon-nobita-va-vung-dat-ly-tuong-tren-bau-troi' || posterUrl.includes('uux6M8z3') || backdropUrl.includes('zaAo7ytw')) {
      posterUrl = 'https://phimimg.com/upload/vod/20250521-1/27f8594f3cb3fc39982d825896a8a9cf.jpg'
      backdropUrl = 'https://phimimg.com/upload/vod/20250521-1/e0d158cdb1b12f7cae32426dc3695ee0.jpg'
    } else if (slug === 'shin-cau-be-but-chi-31-dai-chien-sieu-nang-luc-sushi-bay') {
      posterUrl = 'https://phimimg.com/upload/vod/20260402-1/56d3d6c53133e6e2f96fc19a35580b91.jpg'
      backdropUrl = 'https://phimimg.com/upload/vod/20260402-1/0f07d9968e1b28a1c2dce38834255d16.jpg'
    } else if (slug === 'toi-thay-hoa-vang-tren-co-xanh' || backdropUrl.includes('35826e17')) {
      posterUrl = 'https://phimimg.com/upload/vod/20260123-1/fc1b1379882e1af185f25791c4e5496a.jpg'
      backdropUrl = 'https://i.ytimg.com/vi/DSwRXkWCdJE/maxresdefault.jpg'
    }

    return { posterUrl, backdropUrl }
  }

  /**
   * 1. Ingest newly updated movies from KKPhim with multi-page discovery
   */
  public static async fetchKKPhimNewReleases(limit = 24, pages = 2): Promise<NormalizedMoviePayload[]> {
    const allItems: any[] = []

    for (let p = 1; p <= pages; p++) {
      const url = `${config.cinema.kkphimApiBaseUrl}/danh-sach/phim-moi-cap-nhat?page=${p}`
      const data = await this.fetchJson<any>(url)
      if (data && Array.isArray(data.items)) {
        allItems.push(...data.items)
      }
    }

    if (allItems.length === 0) return []

    const items = allItems.slice(0, limit)
    const results: NormalizedMoviePayload[] = []

    // Fetch details in batches of 4 to prevent network throttling
    const batchSize = 4
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize)
      const batchPromises = batch.map(async (item: any) => {
        const detail = await this.fetchKKPhimDetail(item.slug)
        const isSeries = item.type === 'series' || (detail?.episodes && detail.episodes.length > 1)
        const media = this.sanitizeKkphimMedia(item.slug, item.poster_url, item.thumb_url)

        const payload: NormalizedMoviePayload = {
          titleVi: item.name,
          titleOrigin: item.origin_name || item.name,
          slug: item.slug,
          type: isSeries ? 'tv_series' : 'movie',
          synopsis: detail?.synopsis || 'Phim mới cập nhật với chất lượng cao nhất.',
          posterUrl: media.posterUrl,
          backdropUrl: media.backdropUrl,
          videoStreamUrl: detail?.videoStreamUrl || undefined,
          streamSource: 'kkphim',
          releaseYear: item.year || new Date().getFullYear(),
          duration: isSeries ? `${detail?.episodes?.length || 1} Tập` : '1h 45m',
          rating: 8.8,
          ageRating: 'PG-13',
          quality: '1080P FULL HD',
          audio: 'VIETSUB / LỒNG TIẾNG',
          director: detail?.director || 'Đang cập nhật',
          castData: detail?.castData || [],
          status: 'published',
          isTheatrical: false,
          isFeatured: false,
          genreIds: detail?.genres?.length ? detail.genres : ['action'],
          categoryIds: ['trending', 'new-releases'],
          episodes: detail?.episodes || [],
        }
        return payload
      })

      const resolved = await Promise.all(batchPromises)
      results.push(...resolved)
    }

    return results
  }

  /**
   * Helper to ingest from standard KKPhim category listing (e.g. phim-le, phim-bo, hoat-hinh)
   */
  public static async fetchKKPhimCategory(
    categorySlug: 'phim-le' | 'phim-bo' | 'hoat-hinh',
    categoryTag: string,
    limit = 12
  ): Promise<NormalizedMoviePayload[]> {
    const url = `${config.cinema.kkphimApiBaseUrl}/v1/api/danh-sach/${categorySlug}?page=1`
    const data = await this.fetchJson<any>(url)
    const items = data?.data?.items || data?.items || []
    if (!Array.isArray(items)) return []

    const targetItems = items.slice(0, limit)
    const results: NormalizedMoviePayload[] = []
    const batchSize = 4

    for (let index = 0; index < targetItems.length; index += batchSize) {
      const batch = targetItems.slice(index, index + batchSize)
      const batchResults = await Promise.all(batch.map(async (item): Promise<NormalizedMoviePayload | null> => {
        const detail = await this.fetchKKPhimDetail(item.slug)
        const hasPlayableEpisode = detail?.episodes?.some((episode) => episode.linkM3u8 || episode.linkEmbed)
        if (!detail || !hasPlayableEpisode || !item.poster_url || !item.thumb_url) return null

        const media = this.sanitizeKkphimMedia(item.slug, item.poster_url, item.thumb_url)
        const isSeries =
          categorySlug === 'phim-bo' ||
          item.type === 'series' ||
          (detail.episodes && detail.episodes.length > 1)

        return {
          titleVi: item.name,
          titleOrigin: item.origin_name || item.name,
          slug: item.slug,
          type: isSeries ? 'tv_series' : 'movie',
          synopsis: detail.synopsis || 'Nội dung chọn lọc chất lượng cao.',
          posterUrl: media.posterUrl,
          backdropUrl: media.backdropUrl,
          videoStreamUrl: detail.videoStreamUrl || undefined,
          streamSource: 'kkphim',
          releaseYear: item.year || new Date().getFullYear(),
          duration: isSeries ? `${detail.episodes?.length || 1} Tập` : '1h 50m',
          rating: 8.7,
          ageRating: 'PG-13',
          quality: '1080P FULL HD',
          audio: 'VIETSUB / THUYẾT MINH',
          director: detail.director || 'Đang cập nhật',
          castData: detail.castData || [],
          status: 'published',
          isTheatrical: false,
          isFeatured: false,
          genreIds: detail.genres?.length ? detail.genres : ['action'],
          categoryIds: [categoryTag, 'trending'],
          episodes: detail.episodes || [],
        }
      }))
      results.push(...batchResults.filter((movie): movie is NormalizedMoviePayload => movie !== null))
    }

    return results
  }

  /**
   * 2. Ingest Theatrical Movies from KKPhim
   */
  public static async fetchKKPhimTheatrical(limit = 15): Promise<NormalizedMoviePayload[]> {
    const url = `${config.cinema.kkphimApiBaseUrl}/v1/api/danh-sach/phim-chieu-rap?page=1`
    const data = await this.fetchJson<any>(url)
    const items = data?.data?.items || data?.items || []
    if (!Array.isArray(items)) return []

    const targetItems = items.slice(0, limit)
    const results: NormalizedMoviePayload[] = []

    for (const item of targetItems) {
      const detail = await this.fetchKKPhimDetail(item.slug)
      const media = this.sanitizeKkphimMedia(item.slug, item.poster_url, item.thumb_url)
      const payload: NormalizedMoviePayload = {
        titleVi: item.name,
        titleOrigin: item.origin_name || item.name,
        slug: item.slug,
        type: 'movie',
        synopsis: detail?.synopsis || 'Bom tấn chiếu rạp đỉnh cao.',
        posterUrl: media.posterUrl,
        backdropUrl: media.backdropUrl,
        videoStreamUrl: detail?.videoStreamUrl || undefined,
        streamSource: 'kkphim',
        releaseYear: item.year || new Date().getFullYear(),
        duration: '2h 05m',
        rating: 9.0,
        ageRating: 'PG-13',
        quality: '4K ULTRA HD',
        audio: 'DOLBY ATMOS',
        director: detail?.director || 'Nhà phát hành rạp toàn quốc',
        castData: detail?.castData || [],
        status: 'published',
        isTheatrical: true,
        isFeatured: true,
        genreIds: [...(detail?.genres || ['action']), 'theatrical_vn'],
        categoryIds: ['vietnam-cinema', 'trending'],
        episodes: detail?.episodes || [],
      }
      results.push(payload)
    }

    return results
  }

  /**
   * 3. Ingest Anime Franchise Theatrical Movies (Conan, Doraemon, Shin, Dragon Ball, Naruto, One Piece)
   */
  public static async fetchKKPhimAnimeFranchises(): Promise<NormalizedMoviePayload[]> {
    const franchises = [
      { key: 'conan', query: 'conan', genre: 'conan' },
      { key: 'doraemon', query: 'doraemon', genre: 'doraemon' },
      { key: 'shin', query: 'shin', genre: 'shin' },
      { key: 'dragonball', query: 'dragon ball', genre: 'dragonball' },
      { key: 'naruto', query: 'naruto', genre: 'naruto' },
      { key: 'onepiece', query: 'one piece', genre: 'action' },
    ]

    const results: NormalizedMoviePayload[] = []

    for (const f of franchises) {
      const url = `${config.cinema.kkphimApiBaseUrl}/v1/api/tim-kiem?keyword=${encodeURIComponent(f.query)}&limit=4`
      const data = await this.fetchJson<any>(url)
      const items = data?.data?.items || data?.items || []
      if (!Array.isArray(items)) continue

      for (const item of items.slice(0, 3)) {
        const detail = await this.fetchKKPhimDetail(item.slug)
        const media = this.sanitizeKkphimMedia(item.slug, item.poster_url, item.thumb_url)
        const payload: NormalizedMoviePayload = {
          titleVi: item.name,
          titleOrigin: item.origin_name || item.name,
          slug: item.slug,
          type: 'movie',
          synopsis: detail?.synopsis || `Siêu phẩm hoạt hình chiếu rạp ${item.name}`,
          posterUrl: media.posterUrl,
          backdropUrl: media.backdropUrl,
          videoStreamUrl: detail?.videoStreamUrl || undefined,
          streamSource: 'kkphim',
          releaseYear: item.year || 2024,
          duration: '1h 50m',
          rating: 9.3,
          ageRating: 'G',
          quality: '4K ULTRA HD',
          audio: 'DOLBY ATMOS',
          director: detail?.director || 'Toho / TMS Entertainment',
          castData: detail?.castData || [],
          status: 'published',
          isTheatrical: true,
          isFeatured: true,
          genreIds: ['animation', f.genre, 'anime_theatrical'],
          categoryIds: ['anime-collection', 'trending'],
          episodes: detail?.episodes || [],
        }
        results.push(payload)
      }
    }

    return results
  }

  /**
   * 4. Ingest TMDB Theatrical Movies in Vietnam
   */
  public static async fetchTMDBTheatrical(): Promise<NormalizedMoviePayload[]> {
    const key = config.cinema.tmdbApiKey
    if (!key || key.trim().length === 0) return []

    const url = `${config.cinema.tmdbBaseUrl}/movie/now_playing?api_key=${key}&region=VN&language=vi-VN&page=1`
    const data = await this.fetchJson<any>(url)
    if (!data || !Array.isArray(data.results)) return []

    const results: NormalizedMoviePayload[] = []
    for (const m of data.results.slice(0, 10)) {
      if (!m.poster_path && !m.backdrop_path) continue

      results.push({
        titleVi: m.title,
        titleOrigin: m.original_title,
        slug: `tmdb-${m.id}-${m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.replace(/^-|-$/g, ''),
        type: 'movie',
        synopsis: m.overview || 'Tác phẩm điện ảnh chiếu rạp quốc tế.',
        posterUrl: m.poster_path
          ? `${config.cinema.tmdbImageBaseUrl}/w780${m.poster_path}`
          : 'https://image.tmdb.org/t/p/w780/uK7OJICKSNIrhhbGNvh0TaV4M9a.jpg',
        backdropUrl: m.backdrop_path
          ? `${config.cinema.tmdbImageBaseUrl}/original${m.backdrop_path}`
          : 'https://image.tmdb.org/t/p/original/wT3rtmVjc9aRtnJQTav1Tc0HQMS.jpg',
        streamSource: 'youtube',
        releaseYear: m.release_date ? new Date(m.release_date).getFullYear() : 2024,
        duration: '2h 10m',
        rating: Number((m.vote_average || 8.5).toFixed(1)),
        ageRating: 'PG-13',
        quality: '4K ULTRA HD',
        audio: 'DOLBY ATMOS',
        tmdbId: m.id,
        status: 'published',
        isTheatrical: true,
        isFeatured: false,
        genreIds: (m.genre_ids && m.genre_ids.length > 0)
          ? [...m.genre_ids.map((gid: number) => TMDB_GENRES_MAP[gid]).filter(Boolean), 'theatrical_vn']
          : ['action', 'theatrical_vn'],
        categoryIds: ['trending'],
      })
    }

    return results
  }

  /**
   * Upsert a movie and its catalogue relations atomically.
   */
  public static async upsertMovie(movie: NormalizedMoviePayload, requirePersistence = false): Promise<'created' | 'updated' | 'skipped'> {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const categoryIds = movie.categoryIds ?? []

        await Promise.all([
          tx.genre.createMany({
            data: movie.genreIds.map((id) => ({
              id,
              nameVi: id.replace(/[-_]/g, ' ').toUpperCase(),
              nameEn: id.replace(/[-_]/g, ' '),
              slug: id,
            })),
            skipDuplicates: true,
          }),
          categoryIds.length
            ? tx.category.createMany({
                data: categoryIds.map((id) => ({
                  id,
                  nameVi: id.replace(/[-_]/g, ' ').toUpperCase(),
                  nameEn: id.replace(/[-_]/g, ' '),
                  slug: id,
                })),
                skipDuplicates: true,
              })
            : Promise.resolve(),
        ])

        const existing = await tx.movie.findFirst({
          where: {
            OR: [{ slug: movie.slug }, ...(movie.tmdbId ? [{ tmdbId: movie.tmdbId }] : [])],
          },
        })

        if (existing) {
          await tx.movie.update({
            where: { id: existing.id },
            data: {
              titleVi: movie.titleVi,
              synopsis: movie.synopsis || existing.synopsis,
              posterUrl: movie.posterUrl || existing.posterUrl,
              backdropUrl: movie.backdropUrl || existing.backdropUrl,
              videoStreamUrl: movie.videoStreamUrl || existing.videoStreamUrl,
              rating: Math.max(existing.rating, movie.rating),
              director: movie.director || existing.director,
              castData: (movie.castData as any) || existing.castData,
            },
          })

          if (movie.genreIds.length) {
            await tx.movieGenre.createMany({
              data: movie.genreIds.map((genreId) => ({ movieId: existing.id, genreId })),
              skipDuplicates: true,
            })
          }
          if (categoryIds.length) {
            await tx.movieCategory.createMany({
              data: categoryIds.map((categoryId) => ({ movieId: existing.id, categoryId })),
              skipDuplicates: true,
            })
          }

          await persistMovieEpisodes(tx, existing.id, movie.episodes ?? [])

          return { id: existing.id, outcome: 'updated' as const }
        }

        const createdMovie = await tx.movie.create({
          data: {
            titleVi: movie.titleVi,
            titleOrigin: movie.titleOrigin,
            slug: movie.slug,
            type: movie.type,
            synopsis: movie.synopsis,
            posterUrl: movie.posterUrl,
            backdropUrl: movie.backdropUrl,
            trailerUrl: movie.trailerUrl,
            youtubeKey: movie.youtubeKey,
            videoStreamUrl: movie.videoStreamUrl,
            streamSource: movie.streamSource,
            releaseYear: movie.releaseYear,
            duration: movie.duration,
            rating: movie.rating,
            ageRating: movie.ageRating,
            quality: movie.quality,
            audio: movie.audio,
            director: movie.director,
            castData: movie.castData as any,
            tmdbId: movie.tmdbId,
            status: movie.status,
            isTheatrical: movie.isTheatrical,
            isFeatured: movie.isFeatured,
            genres: {
              create: movie.genreIds.map((genreId) => ({ genre: { connect: { id: genreId } } })),
            },
            categories: categoryIds.length
              ? {
                  create: categoryIds.map((categoryId) => ({
                    category: { connect: { id: categoryId } },
                  })),
                }
              : undefined,
          },
        })

        await persistMovieEpisodes(tx, createdMovie.id, movie.episodes ?? [])
        return { id: createdMovie.id, outcome: 'created' as const }
      }, { timeout: 15_000 })

      this.inMemoryMoviesStore.set(result.id, movie)
      return result.outcome
    } catch (err) {
      if (requirePersistence) throw err
      console.warn(`[MovieIngestionService]: DB upsert failed for ${movie.slug}, maintaining in-memory fallback:`, err)
      const alreadyCached = Array.from(this.inMemoryMoviesStore.values()).some((cached) => cached.slug === movie.slug)
      this.inMemoryMoviesStore.set(movie.slug, movie)
      return alreadyCached ? 'updated' : 'created'
    }
  }

  /** Refresh a known movie's provider episode groups without scanning the newest catalogue page. */
  public static async refreshMovieEpisodesBySlug(slug: string): Promise<SyncResult> {
    const startedAt = Date.now()
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) {
      throw new Error('Movie provider slug is invalid.')
    }

    const movie = await prisma.movie.findUnique({ where: { slug }, select: { id: true } })
    if (!movie) throw new Error(`Movie not found for provider slug: ${slug}`)

    const detail = await this.fetchKKPhimDetail(slug)
    if (!detail?.episodes?.length) {
      throw new Error(`Provider returned no episodes for movie: ${slug}`)
    }

    await prisma.$transaction(
      (tx) => persistMovieEpisodes(tx, movie.id, detail.episodes!),
      { timeout: 30_000 },
    )

    const episodeNumbers = new Set(detail.episodes.map((episode) => episode.episodeNumber))
    return {
      success: true,
      totalProcessed: 1,
      newInserted: 0,
      updated: 1,
      errors: [],
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      sources: [`KKPhim detail (${detail.episodes.length} provider entries, ${episodeNumbers.size} unique episodes)`],
    }
  }

  /**
   * Orchestrates an automated full movie synchronization run
   */
  public static async runFullSync(options: SyncOptions = {}): Promise<SyncResult> {
    const startTime = Date.now()
    const opts: SyncOptions = {
      includeKKPhimNew: true,
      includeKKPhimTheatrical: true,
      includeKKPhimAnime: true,
      includeTMDBTheatrical: true,
      includeKKPhimSingle: false,
      includeKKPhimSeries: false,
      includeKKPhimAnimation: false,
      maxItemsPerSource: 24,
      pagesPerSource: 2,
      ...options,
    }

    const collectedMovies: NormalizedMoviePayload[] = []
    const sources: string[] = []
    const errors: string[] = []

    // 1. Source: KKPhim Newly Updated Movies (Multi-page automatic discovery)
    if (opts.includeKKPhimNew) {
      try {
        const newReleases = await this.fetchKKPhimNewReleases(opts.maxItemsPerSource, opts.pagesPerSource || 2)
        collectedMovies.push(...newReleases)
        sources.push('KKPhim Mới Cập Nhật')
      } catch (e) {
        errors.push(`KKPhim New: ${(e as Error).message}`)
      }
    }

    // 2. Source: KKPhim Theatrical Releases
    if (opts.includeKKPhimTheatrical) {
      try {
        const theatrical = await this.fetchKKPhimTheatrical(15)
        collectedMovies.push(...theatrical)
        sources.push('KKPhim Chiếu Rạp')
      } catch (e) {
        errors.push(`KKPhim Theatrical: ${(e as Error).message}`)
      }
    }

    // 3. Source: KKPhim Anime Collections
    if (opts.includeKKPhimAnime) {
      try {
        const anime = await this.fetchKKPhimAnimeFranchises()
        collectedMovies.push(...anime)
        sources.push('Anime Chiếu Rạp (Conan, Doraemon, Shin...)')
      } catch (e) {
        errors.push(`Anime Franchises: ${(e as Error).message}`)
      }
    }

    // 4. Source: TMDB Vietnam Now Playing
    if (opts.includeTMDBTheatrical) {
      try {
        const tmdbMovies = await this.fetchTMDBTheatrical()
        if (tmdbMovies.length > 0) {
          collectedMovies.push(...tmdbMovies)
          sources.push('TMDB Rạp Việt Nam 4K')
        }
      } catch (e) {
        errors.push(`TMDB Theatrical: ${(e as Error).message}`)
      }
    }

    // 5. Optional Source: KKPhim Single Movies (Phim Lẻ)
    if (opts.includeKKPhimSingle) {
      try {
        const single = await this.fetchKKPhimCategory('phim-le', 'single-movies', opts.maxItemsPerSource ?? 12)
        collectedMovies.push(...single)
        sources.push('KKPhim Phim Lẻ Tuyển Chọn')
      } catch (e) {
        errors.push(`KKPhim Single: ${(e as Error).message}`)
      }
    }

    // 6. Optional Source: KKPhim TV Series (Phim Bộ)
    if (opts.includeKKPhimSeries) {
      try {
        const series = await this.fetchKKPhimCategory('phim-bo', 'series', opts.maxItemsPerSource ?? 12)
        collectedMovies.push(...series)
        sources.push('KKPhim Phim Bộ Đỉnh Cao')
      } catch (e) {
        errors.push(`KKPhim Series: ${(e as Error).message}`)
      }
    }

    // 7. Optional Source: KKPhim Animation (Hoạt Hình)
    if (opts.includeKKPhimAnimation) {
      try {
        const anim = await this.fetchKKPhimCategory('hoat-hinh', 'animation', opts.maxItemsPerSource ?? 12)
        collectedMovies.push(...anim)
        sources.push('KKPhim Hoạt Hình & Anime')
      } catch (e) {
        errors.push(`KKPhim Animation: ${(e as Error).message}`)
      }
    }

    // Deduplicate collected items by slug
    const dedupeMap = new Map<string, NormalizedMoviePayload>()
    for (const m of collectedMovies) {
      if (!dedupeMap.has(m.slug)) {
        dedupeMap.set(m.slug, m)
      }
    }

    const uniqueItems = Array.from(dedupeMap.values())
    let newInserted = 0
    let updated = 0

    // Upsert into storage
    for (const item of uniqueItems) {
      const res = await this.upsertMovie(item, opts.requirePersistence)
      if (res === 'created') newInserted++
      if (res === 'updated') updated++
    }

    // Invalidate public and admin cache tags so client instantly sees fresh movies
    inMemoryCache.invalidatePrefix('movies')
    inMemoryCache.invalidatePrefix('dashboard')
    inMemoryCache.invalidatePrefix('taxonomies')

    const durationMs = Date.now() - startTime
    const result: SyncResult = {
      success: errors.length === 0 || uniqueItems.length > 0,
      totalProcessed: uniqueItems.length,
      newInserted,
      updated,
      errors,
      durationMs,
      timestamp: new Date().toISOString(),
      sources,
    }

    // Write audit log
    await AuditLogService.record({
      action: 'movie.auto_sync',
      actorRole: opts.triggeredBy ? 'admin' : 'system_cron',
      entityType: 'Movie',
      detailsAfter: {
        totalProcessed: result.totalProcessed,
        newInserted: result.newInserted,
        updated: result.updated,
        durationMs: result.durationMs,
        sources: result.sources,
        triggeredBy: opts.triggeredBy || 'automated_scheduler',
      },
    })

    return result
  }

  /**
   * Get in-memory fallback catalog
   */
  public static getInMemoryCatalog(): NormalizedMoviePayload[] {
    return Array.from(this.inMemoryMoviesStore.values())
  }
}
