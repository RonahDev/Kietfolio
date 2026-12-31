import { SITE_CONFIG } from '@/config'
import type { MovieItem } from '../types/cinema'
import { CINEMA_MOVIES } from '../data/moviesData'
import { normalizeGenreSlug } from '../utils/genreUtils'
import { CORRUPTED_CDN_HASH_OVERRIDE } from '../utils/imageFallbacks'

/**
 * Sanitize raw external media URL against known third-party CDN corruptions & route through wsrv.nl
 */
function sanitizeMediaUrl(rawUrl?: string, type: 'poster' | 'backdrop' = 'poster'): string {
  if (!rawUrl || typeof rawUrl !== 'string') return ''
  const clean = rawUrl.trim()
  if (clean.startsWith('data:')) return clean

  for (const [hashSnippet, override] of Object.entries(CORRUPTED_CDN_HASH_OVERRIDE)) {
    if (clean.includes(hashSnippet)) {
      return type === 'backdrop' ? override.backdrop : override.poster
    }
  }

  // Direct handling for phimimg.com: wsrv.nl blocks phimimg under policy, so unwrap and serve directly over HTTPS
  if (clean.includes('phimimg.com')) {
    try {
      const match = decodeURIComponent(clean).match(/phimimg\.com\/.*$/)
      if (match) {
        const cleanPath = match[0].replace(/&output=webp.*$/, '').replace(/&w=\d+.*$/, '')
        return `https://${cleanPath}`
      }
    } catch {
      // Fallback to original URL if URI decoding fails
    }
    return clean
  }

  // Wrap TMDb URLs through Cloudflare Edge proxy wsrv.nl to bypass Vietnamese ISP DNS blocks
  if (clean.includes('image.tmdb.org') && !clean.includes('wsrv.nl')) {
    const rawPath = clean.replace(/^https?:\/\//, '')
    return `https://wsrv.nl/?url=${encodeURIComponent(rawPath)}&output=webp`
  }

  return clean
}

// TMDb Response Data Contracts
interface TMDbMovieDto {
  id: number
  title: string
  original_title?: string
  overview?: string
  backdrop_path?: string | null
  poster_path?: string | null
  release_date?: string
  vote_average: number
  genre_ids?: number[]
}

interface TMDbVideoDto {
  key: string
  site: string
  type: string
}

// KKPhim Response Data Contracts
interface KKPhimItemDto {
  _id?: string
  name: string
  slug: string
  origin_name?: string
  poster_url: string
  thumb_url: string
  year?: number
  time?: string
  chieurap?: boolean
  country?: Array<{ id?: string; name?: string; slug?: string }>
  category?: Array<{ id?: string; name?: string; slug?: string }>
}

interface KKPhimEpisodeServerDto {
  server_name: string
  server_data: Array<{
    name: string
    slug: string
    filename?: string
    link_embed?: string
    link_m3u8?: string
  }>
}

interface KKPhimDetailDto {
  status: boolean
  msg?: string
  movie: {
    _id: string
    name: string
    slug: string
    origin_name: string
    content: string
    type: string
    status: string
    thumb_url: string
    poster_url: string
    time: string
    episode_current: string
    episode_total: string
    quality: string
    lang: string
    year: number
    actor?: string[]
    director?: string[]
    category?: Array<{ id: string; name: string; slug: string }>
    country?: Array<{ id: string; name: string; slug: string }>
  }
  episodes?: KKPhimEpisodeServerDto[]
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

// Sample 4K Showcase HLS Stream for International Blockbusters
const SHOWCASE_HLS_STREAM =
  'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8'

// Helper to safely extract items array from various KKPhim response formats
function extractKKPhimItems(data: unknown): KKPhimItemDto[] {
  if (!data || typeof data !== 'object') return []
  const obj = data as Record<string, unknown>
  const dataField = obj.data as Record<string, unknown> | undefined

  if (dataField && Array.isArray(dataField.items)) {
    return dataField.items as KKPhimItemDto[]
  }
  if (Array.isArray(obj.items)) {
    return obj.items as KKPhimItemDto[]
  }
  if (dataField && Array.isArray(dataField.item)) {
    return dataField.item as KKPhimItemDto[]
  }
  return []
}

function resolveKKPhimImageUrl(rawPath?: string | null): string {
  if (!rawPath || typeof rawPath !== 'string') return ''
  const trimmed = rawPath.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http')) return trimmed
  const cleanRelative = trimmed.replace(/^\/+/, '')
  return `${SITE_CONFIG.cinema.kkphimImageBaseUrl}/${cleanRelative}`
}

function mapKKPhimListItem(
  item: KKPhimItemDto,
  options: {
    idPrefix: string
    tagline: string
    defaultGenres: string[]
    defaultYear?: number
    defaultRating?: number
    forceVietnamese?: boolean
    extraFlags?: Partial<MovieItem>
  }
): MovieItem {
  const rawPoster = resolveKKPhimImageUrl(item.poster_url)
  const rawBackdrop = resolveKKPhimImageUrl(item.thumb_url)

  const posterUrl = sanitizeMediaUrl(rawPoster || rawBackdrop, 'poster')
  const backdropUrl = sanitizeMediaUrl(rawBackdrop || rawPoster, 'backdrop')

  const isVn =
    options.forceVietnamese ??
    Boolean(
      item.country?.some(
        (c) => c.slug === 'viet-nam' || c.name?.toLowerCase().includes('việt nam')
      )
    )

  const rawCategories = (item.category || []).map((c) => c.slug || c.name || '')
  const normalizedCategories = rawCategories.map((c) => normalizeGenreSlug(c)).filter(Boolean)
  const categories = Array.from(
    new Set(normalizedCategories.length > 0 ? normalizedCategories : options.defaultGenres)
  )
  if (isVn && options.extraFlags?.isTheatrical && !categories.includes('theatrical_vn')) {
    categories.push('theatrical_vn')
  }

  return {
    id: `${options.idPrefix}-${item.slug}`,
    slug: item.slug,
    title: item.name,
    originTitle: item.origin_name || item.name,
    tagline: options.tagline,
    synopsis: `Phim ${item.name} (${item.origin_name || item.year || ''}). Tác phẩm chọn lọc chất lượng Full HD Vietsub phát trực tiếp chuẩn HLS tại CinemaStream 4K.`,
    backdropUrl: backdropUrl || posterUrl,
    posterUrl: posterUrl || backdropUrl,
    trailerUrl: '',
    videoStreamUrl: '',
    year: item.year || options.defaultYear || 2025,
    rating: options.defaultRating ?? 8.8,
    matchPercentage: 95,
    maturityRating: 'PG-13',
    duration: item.time || '105 phút',
    quality: '1080P FULL HD',
    audio: 'DOLBY 5.1',
    genres: categories,
    director: 'Đang cập nhật',
    cast: [{ name: 'Dàn diễn viên chính', role: 'Diễn xuất chính' }],
    isVietnamese: isVn,
    streamSource: 'kkphim',
    ...options.extraFlags,
  }
}

async function fetchKKPhimListEndpoint(
  endpointPath: string,
  limit: number,
  mapOptions: Parameters<typeof mapKKPhimListItem>[1]
): Promise<MovieItem[]> {
  try {
    const url = `${SITE_CONFIG.cinema.kkphimApiBaseUrl}${endpointPath}`
    const res = await fetch(url)
    if (!res.ok) return []

    const data = await res.json()
    const items = extractKKPhimItems(data)
    if (items.length === 0) return []

    return items.slice(0, limit).map((item) => mapKKPhimListItem(item, mapOptions))
  } catch (err) {
    console.warn(`[CinemaService]: KKPhim endpoint ${endpointPath} failed:`, err)
    return []
  }
}

/**
 * Fetch Theatrical Movies (Phim Chiếu Rạp) currently playing in Vietnam
 * Integrates KKPhim's dedicated Theatrical release catalog (phim-chieu-rap)
 * with direct .m3u8 streaming capabilities
 */
export async function fetchTheatricalMovies(): Promise<MovieItem[]> {
  return fetchKKPhimListEndpoint('/v1/api/danh-sach/phim-chieu-rap?page=1', 15, {
    idPrefix: 'rap',
    tagline: 'Phim điện ảnh chiếu rạp mới nhất tại Việt Nam',
    defaultGenres: ['action', 'drama'],
    defaultYear: 2026,
    defaultRating: 9.0,
    extraFlags: {
      isTheatrical: true,
      matchPercentage: 97,
      director: 'Rạp chiếu toàn quốc',
    },
  })
}

/**
 * Fetch Single Feature Movies (Phim Lẻ Mới Tuyển Chọn) from KKPhim API
 */
export async function fetchKKPhimSingleMovies(page = 1): Promise<MovieItem[]> {
  return fetchKKPhimListEndpoint(`/v1/api/danh-sach/phim-le?page=${page}&limit=16`, 16, {
    idPrefix: 'kk-le',
    tagline: 'Phim lẻ điện ảnh Full HD cập nhật mới từ KKPhim API',
    defaultGenres: ['action', 'drama'],
    defaultYear: 2025,
    defaultRating: 8.7,
    extraFlags: { isTrending: true },
  })
}

/**
 * Fetch Multi-Episode TV Series (Phim Bộ Hot) from KKPhim API
 */
export async function fetchKKPhimSeriesMovies(page = 1): Promise<MovieItem[]> {
  return fetchKKPhimListEndpoint(`/v1/api/danh-sach/phim-bo?page=${page}&limit=16`, 16, {
    idPrefix: 'kk-bo',
    tagline: 'Phim bộ truyền hình dài tập Châu Á & Quốc Tế',
    defaultGenres: ['drama', 'romance'],
    defaultYear: 2025,
    defaultRating: 8.9,
  })
}

/**
 * Fetch Animation & Anime Series/Movies (Hoạt Hình & Anime) from KKPhim API
 */
export async function fetchKKPhimAnimeMovies(page = 1): Promise<MovieItem[]> {
  return fetchKKPhimListEndpoint(`/v1/api/danh-sach/hoat-hinh?page=${page}&limit=16`, 16, {
    idPrefix: 'kk-anime',
    tagline: 'Thế giới Anime & Hoạt hình Vietsub cập nhật liên tục',
    defaultGenres: ['animation', 'adventure', 'action'],
    defaultYear: 2025,
    defaultRating: 9.0,
    extraFlags: { isAnimeTheatrical: true, isTrending: true },
  })
}

/** Fetch the provider's broader animation genre, including international family cartoons. */
export async function fetchKKPhimAnimationMovies(page = 1): Promise<MovieItem[]> {
  return fetchKKPhimListEndpoint(`/v1/api/the-loai/hoat-hinh?page=${page}&limit=16`, 16, {
    idPrefix: 'kk-animation',
    tagline: 'Phim hoạt hình đa quốc gia được cập nhật từ KKPhim.',
    defaultGenres: ['animation', 'family', 'adventure'],
    defaultYear: new Date().getFullYear(),
    defaultRating: 8.7,
    extraFlags: { isTrending: true },
  })
}

/**
 * Search Movies Dynamically via KKPhim Live Search API
 */
export async function searchKKPhimMovies(keyword: string): Promise<MovieItem[]> {
  const clean = keyword.trim()
  if (clean.length < 2) return []
  return fetchKKPhimListEndpoint(
    `/v1/api/tim-kiem?keyword=${encodeURIComponent(clean)}&limit=12`,
    12,
    {
      idPrefix: 'kk-search',
      tagline: `Kết quả tìm kiếm trực tuyến cho "${clean}"`,
      defaultGenres: ['action', 'drama'],
      defaultYear: 2025,
      defaultRating: 8.6,
    }
  )
}

/**
 * Fetch TMDb Theatrical Movies currently in Vietnamese Theaters (region=VN)
 */
export async function fetchTMDbNowPlayingVietnam(): Promise<MovieItem[]> {
  const apiKey = SITE_CONFIG.cinema.tmdbApiKey
  if (!apiKey || apiKey.trim().length === 0) return []

  try {
    const url = `${SITE_CONFIG.cinema.tmdbBaseUrl}/movie/now_playing?api_key=${apiKey}&region=VN&language=vi-VN`
    const res = await fetch(url)
    if (!res.ok) return []

    const data: { results: TMDbMovieDto[] } = await res.json()
    if (!data.results || data.results.length === 0) return []

    return data.results.slice(0, 10).map((m) => {
      const year = m.release_date ? new Date(m.release_date).getFullYear() : 2026
      const rating = Number(m.vote_average.toFixed(1))
      const matchPercentage = Math.min(99, Math.max(80, Math.round(rating * 10)))
      const genres = (m.genre_ids || [])
        .map((id) => TMDB_GENRES_MAP[id] || 'action')
        .slice(0, 3)

      const backdropUrl = m.backdrop_path
        ? `${SITE_CONFIG.cinema.tmdbImageBaseUrl}/original${m.backdrop_path}`
        : 'https://image.tmdb.org/t/p/original/wT3rtmVjc9aRtnJQTav1Tc0HQMS.jpg'

      const posterUrl = m.poster_path
        ? `${SITE_CONFIG.cinema.tmdbImageBaseUrl}/w780${m.poster_path}`
        : 'https://image.tmdb.org/t/p/w780/uK7OJICKSNIrhhbGNvh0TaV4M9a.jpg'

      return {
        id: `tmdb-rap-${m.id}`,
        tmdbId: m.id,
        title: m.title || m.original_title || 'Phim Rạp Quốc Tế',
        originTitle: m.original_title,
        tagline: 'Khởi chiếu tại các cụm rạp CGV, Lotte, BHD, Galaxy Cinema Việt Nam',
        synopsis: m.overview && m.overview.trim().length > 0
          ? m.overview
          : 'Tác phẩm điện ảnh bom tấn đang công chiếu tại các rạp chiếu phim trên toàn quốc.',
        backdropUrl,
        posterUrl,
        trailerUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(m.title + ' trailer official')}`,
        videoStreamUrl: SHOWCASE_HLS_STREAM,
        year,
        rating,
        matchPercentage,
        maturityRating: rating >= 8.0 ? 'R' : 'PG-13',
        duration: '120 phút',
        quality: '4K ULTRA HD',
        audio: 'DOLBY ATMOS',
        genres: genres.length > 0 ? genres : ['action'],
        director: 'Đạo diễn Hollywood / Quốc Tế',
        cast: [{ name: 'Dàn diễn viên rạp chiếu', role: 'Diễn viên chính' }],
        isTheatrical: true,
        streamSource: 'hls',
      }
    })
  } catch (err) {
    console.warn('[CinemaService]: TMDb now playing fetch failed:', err)
    return []
  }
}

/**
 * Fetch Trending Blockbusters from TMDb API
 * Retrieves 4K backdrops, posters, ratings, and Vietnamese metadata
 */
export async function fetchTMDbTrendingMovies(): Promise<MovieItem[]> {
  const apiKey = SITE_CONFIG.cinema.tmdbApiKey
  if (!apiKey || apiKey.trim().length === 0) {
    // If TMDb API key not configured, return curated blockbuster subset
    return CINEMA_MOVIES.filter((m) => m.isTrending || m.isFeaturedHero)
  }

  try {
    const url = `${SITE_CONFIG.cinema.tmdbBaseUrl}/trending/movie/week?api_key=${apiKey}&language=vi-VN`
    const res = await fetch(url)
    if (!res.ok) {
      throw new Error(`TMDb API error: ${res.statusText}`)
    }

    const data: { results: TMDbMovieDto[] } = await res.json()
    if (!data.results || data.results.length === 0) {
      return CINEMA_MOVIES.filter((m) => m.isTrending)
    }

    return data.results.slice(0, 10).map((m, index) => {
      const year = m.release_date ? new Date(m.release_date).getFullYear() : 2024
      const rating = Number(m.vote_average.toFixed(1))
      const matchPercentage = Math.min(99, Math.max(80, Math.round(rating * 10)))
      const genres = (m.genre_ids || [])
        .map((id) => TMDB_GENRES_MAP[id] || 'action')
        .slice(0, 3)

      const backdropUrl = m.backdrop_path
        ? `${SITE_CONFIG.cinema.tmdbImageBaseUrl}/original${m.backdrop_path}`
        : 'https://image.tmdb.org/t/p/original/4TMkOnI6rCYxqD059aeeQSBv5mc.jpg'

      const posterUrl = m.poster_path
        ? `${SITE_CONFIG.cinema.tmdbImageBaseUrl}/w780${m.poster_path}`
        : 'https://image.tmdb.org/t/p/w780/AlSEw3akrBZRK9w68gcFQpHHpy3.jpg'

      return {
        id: `tmdb-${m.id}`,
        tmdbId: m.id,
        title: m.title || m.original_title || 'Tác Phẩm Điện Ảnh',
        originTitle: m.original_title,
        tagline: 'Độc quyền trình chiếu tại CinemaStream 4K Theater',
        synopsis: m.overview && m.overview.trim().length > 0
          ? m.overview
          : 'Tác phẩm điện ảnh bom tấn được phục chế chuẩn 4K HDR Atmos.',
        backdropUrl,
        posterUrl,
        trailerUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(m.title + ' trailer')}`,
        videoStreamUrl: SHOWCASE_HLS_STREAM,
        year,
        rating,
        matchPercentage,
        maturityRating: rating >= 8.0 ? 'R' : 'PG-13',
        duration: '2g 28p',
        quality: '4K ULTRA HD',
        audio: 'DOLBY ATMOS',
        genres: genres.length > 0 ? genres : ['action', 'cyberpunk'],
        director: 'TMDb International Studios',
        cast: [
          { name: 'Diễn viên quốc tế', role: 'Nhân vật chính' },
          { name: 'Hollywood Ensemble', role: 'Tuyến nhân vật phụ' },
        ],
        isTrending: true,
        isFeaturedHero: index === 0,
        streamSource: 'hls',
      }
    })
  } catch (err) {
    console.warn('[CinemaService]: TMDb fetch failed, using curated showcase:', err)
    return CINEMA_MOVIES.filter((m) => m.isTrending || m.isFeaturedHero)
  }
}

/**
 * Fetch Free Vietnamese & Asian Movies from KKPhim API (No API Key Required)
 */
export async function fetchKKPhimVietnameseMovies(): Promise<MovieItem[]> {
  const items = await fetchKKPhimListEndpoint('/danh-sach/phim-moi-cap-nhat?page=1', 12, {
    idPrefix: 'kk',
    tagline: 'Phát trực tiếp chuẩn HLS qua KKPhim API',
    defaultGenres: ['action', 'drama'],
    defaultYear: 2024,
    defaultRating: 8.8,
    forceVietnamese: true,
    extraFlags: {
      matchPercentage: 94,
      duration: 'Tập mới',
      audio: 'STEREO',
    },
  })
  return items.length > 0 ? items : CINEMA_MOVIES.filter((m) => m.isVietnamese)
}

export interface KKPhimCuratedCollections {
  koreanRomance: MovieItem[]
  vietnameseComedy: MovieItem[]
  vietnameseTet: MovieItem[]
  vietnameseHistory: MovieItem[]
}

async function fetchKKPhimCollectionItems(endpointPath: string): Promise<KKPhimItemDto[]> {
  try {
    const response = await fetch(`${SITE_CONFIG.cinema.kkphimApiBaseUrl}${endpointPath}`)
    if (!response.ok) return []
    return extractKKPhimItems(await response.json())
  } catch (error) {
    console.warn(`[CinemaService]: Curated collection endpoint ${endpointPath} failed:`, error)
    return []
  }
}

function uniqueProviderItems(items: KKPhimItemDto[]): KKPhimItemDto[] {
  return [...new Map(items.filter((item) => item.slug).map((item) => [item.slug, item])).values()]
}

function providerHasCountry(item: KKPhimItemDto, countrySlug: string): boolean {
  return Boolean(item.country?.some((country) => country.slug === countrySlug))
}

function providerHasGenre(item: KKPhimItemDto, genreIds: string[]): boolean {
  return Boolean(item.category?.some((category) => genreIds.includes(normalizeGenreSlug(category.slug || ''))))
}

function mapCuratedCollection(
  items: KKPhimItemDto[],
  collection: { idPrefix: string; genreTag: string; tagline: string; defaultGenres: string[] },
): MovieItem[] {
  return uniqueProviderItems(items)
    .sort((a, b) => (b.year || 0) - (a.year || 0))
    .slice(0, 18)
    .map((item) => {
      const categories = item.category?.map((category) => normalizeGenreSlug(category.slug || '')).filter(Boolean)
      return mapKKPhimListItem(item, {
        idPrefix: collection.idPrefix,
        tagline: collection.tagline,
        defaultGenres: collection.defaultGenres,
        defaultYear: new Date().getFullYear(),
        defaultRating: 8.5,
        extraFlags: {
          genres: [...new Set([...(categories?.length ? categories : collection.defaultGenres), collection.genreTag])],
        },
      })
    })
}

/** Fetch live provider-backed cultural collections and classify only by provider metadata. */
export async function fetchKKPhimCuratedCollections(): Promise<KKPhimCuratedCollections> {
  const [koreanPages, vietnamPages, tetItems, historyPages] = await Promise.all([
    Promise.all(
      [1, 2, 3, 4].map((page) =>
        fetchKKPhimCollectionItems(`/v1/api/quoc-gia/han-quoc?page=${page}&limit=24`),
      ),
    ),
    Promise.all(
      [1, 2, 3, 4].map((page) =>
        fetchKKPhimCollectionItems(`/v1/api/quoc-gia/viet-nam?page=${page}&limit=24`),
      ),
    ),
    fetchKKPhimCollectionItems('/v1/api/tim-kiem?keyword=tet&limit=30'),
    Promise.all([
      fetchKKPhimCollectionItems('/v1/api/the-loai/lich-su?page=1&limit=100'),
      fetchKKPhimCollectionItems('/v1/api/the-loai/chien-tranh?page=1&limit=100'),
      fetchKKPhimCollectionItems('/v1/api/the-loai/co-trang?page=1&limit=100'),
    ]),
  ])

  const koreanRomance = uniqueProviderItems(koreanPages.flat()).filter(
    (item) => providerHasCountry(item, 'han-quoc') && providerHasGenre(item, ['romance']),
  )
  const vietnameseComedy = uniqueProviderItems(vietnamPages.flat()).filter(
    (item) => providerHasCountry(item, 'viet-nam') && providerHasGenre(item, ['comedy']),
  )
  const vietnameseTet = uniqueProviderItems(tetItems).filter((item) => {
    const title = `${item.name} ${item.origin_name || ''} ${item.slug}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    return providerHasCountry(item, 'viet-nam') && title.includes('tet')
  })
  const vietnameseHistory = uniqueProviderItems(historyPages.flat()).filter(
    (item) =>
      providerHasCountry(item, 'viet-nam') &&
      providerHasGenre(item, ['history', 'war', 'co-trang']),
  )

  return {
    koreanRomance: mapCuratedCollection(koreanRomance, {
      idPrefix: 'kk-korean-romance',
      genreTag: 'korean-romance',
      tagline: 'Tuyển tập tình cảm Hàn Quốc theo dữ liệu quốc gia và thể loại từ KKPhim.',
      defaultGenres: ['romance', 'drama'],
    }),
    vietnameseComedy: mapCuratedCollection(vietnameseComedy, {
      idPrefix: 'kk-vietnamese-comedy',
      genreTag: 'vietnamese-comedy',
      tagline: 'Phim hài Việt Nam được phân loại theo dữ liệu quốc gia và thể loại từ KKPhim.',
      defaultGenres: ['comedy'],
    }),
    vietnameseTet: mapCuratedCollection(vietnameseTet, {
      idPrefix: 'kk-vietnamese-tet',
      genreTag: 'tet-vietnam',
      tagline: 'Phim Việt có chủ đề Tết được tìm thấy từ danh mục KKPhim.',
      defaultGenres: ['comedy', 'family'],
    }),
    vietnameseHistory: mapCuratedCollection(vietnameseHistory, {
      idPrefix: 'kk-vietnamese-history',
      genreTag: 'vietnamese-history',
      tagline: 'Tác phẩm lịch sử và chiến tranh Việt Nam theo phân loại KKPhim.',
      defaultGenres: ['history', 'drama'],
    }),
  }
}

/**
 * Fetch Full Stream Details & M3U8 link for a specific movie from KKPhim
 * Called on-demand when the user clicks "Xem Ngay" on a Vietnamese/KKPhim title
 */
export async function fetchKKPhimStreamDetails(
  slug: string
): Promise<{ videoStreamUrl: string; episodes: Array<{ name: string; slug: string; linkM3u8: string }> } | null> {
  try {
    const url = `${SITE_CONFIG.cinema.kkphimApiBaseUrl}/phim/${slug}`
    const res = await fetch(url)
    if (!res.ok) {
      throw new Error(`Failed to load KKPhim details for ${slug}`)
    }

    const data: KKPhimDetailDto = await res.json()
    if (!data.status || !data.episodes || data.episodes.length === 0) {
      return null
    }

    const firstServer = data.episodes[0]
    const serverData = firstServer?.server_data || []

    const episodes = serverData
      .filter((ep) => ep.link_m3u8 && ep.link_m3u8.trim().length > 0)
      .map((ep) => ({
        name: ep.name,
        slug: ep.slug,
        linkM3u8: ep.link_m3u8 || '',
      }))

    if (episodes.length === 0) return null

    return {
      videoStreamUrl: episodes[0].linkM3u8,
      episodes,
    }
  } catch (err) {
    console.error('[CinemaService]: Error fetching KKPhim stream:', err)
    return null
  }
}

/**
 * Fetch TMDb Video Trailer Key
 */
export async function fetchTMDbTrailerKey(tmdbId: number): Promise<string | null> {
  const apiKey = SITE_CONFIG.cinema.tmdbApiKey
  if (!apiKey) return null

  try {
    const url = `${SITE_CONFIG.cinema.tmdbBaseUrl}/movie/${tmdbId}/videos?api_key=${apiKey}&language=vi-VN`
    let res = await fetch(url)
    let data: { results: TMDbVideoDto[] } = await res.json()

    // If no Vietnamese trailer found, fallback to English trailer
    if (!data.results || data.results.length === 0) {
      const enUrl = `${SITE_CONFIG.cinema.tmdbBaseUrl}/movie/${tmdbId}/videos?api_key=${apiKey}&language=en-US`
      res = await fetch(enUrl)
      data = await res.json()
    }

    const trailer = data.results?.find(
      (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')
    )
    return trailer ? trailer.key : null
  } catch {
    return null
  }
}

/**
 * Fetch Dynamically Synchronized Movies from Kietfolio Backend PostgreSQL Catalog
 * Pulls the latest automated ingestion releases fetched by the background cron worker
 */
export async function fetchBackendLiveMovies(): Promise<MovieItem[]> {
  try {
    const baseUrl = (SITE_CONFIG.apiBaseUrl || '/api').replace(/\/$/, '')
    const moviesUrl = baseUrl.endsWith('/api')
      ? `${baseUrl}/movies?limit=50`
      : `${baseUrl}/api/movies?limit=50`
    const res = await fetch(moviesUrl, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return []
    const data = await res.json()
    if (!data.success || !Array.isArray(data.data?.movies)) return []

    return data.data.movies.map((m: any) => ({
      id: m.id || m.slug,
      title: m.titleVi || m.title,
      originTitle: m.titleOrigin,
      tagline: m.tagline || 'Tác phẩm điện ảnh đỉnh cao tự động nạp từ rạp',
      synopsis: m.synopsis || '',
      backdropUrl: sanitizeMediaUrl(m.backdropUrl, 'backdrop'),
      posterUrl: sanitizeMediaUrl(m.posterUrl, 'poster'),
      trailerUrl: m.trailerUrl || '',
      youtubeKey: m.youtubeKey,
      videoStreamUrl: m.videoStreamUrl || '',
      streamSource: m.streamSource || 'hls',
      year: m.releaseYear || 2024,
      rating: m.rating || 8.8,
      matchPercentage: Math.min(99, Math.round((m.rating || 8.5) * 10)),
      maturityRating: m.ageRating || 'PG-13',
      duration: m.duration || '2h 00m',
      quality: m.quality || '4K ULTRA HD',
      audio: m.audio || 'DOLBY ATMOS',
      genres: Array.isArray(m.genres)
        ? m.genres.map((g: any) => g.slug || g.id || g)
        : ['action'],
      director: m.director || 'Đang cập nhật',
      cast: Array.isArray(m.castData)
        ? m.castData
        : [{ name: 'Diễn viên chính', role: 'Diễn xuất' }],
      isTheatrical: Boolean(m.isTheatrical),
      isFeaturedHero: Boolean(m.isFeatured),
      isTrending: true,
      tmdbId: typeof m.tmdbId === 'number' ? m.tmdbId : undefined,
      slug: m.slug,
    }))
  } catch {
    return []
  }
}
