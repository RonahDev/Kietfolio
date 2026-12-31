export interface MangaPageItem {
  pageNumber: number
  imageUrl: string
  caption: string
}

export interface MangaSeries {
  id: string
  title: string
  originalTitle: string
  author: string
  genre: string[]
  rating: number
  status: string
  coverUrl: string
  description: string
  totalChapters: number
  currentChapter: number
  chapterTitle: string
  pages: MangaPageItem[]
}

export interface AniListMangaDto {
  id?: number
  title?: {
    romaji?: string | null
    english?: string | null
    native?: string | null
  }
  coverImage?: {
    extraLarge?: string | null
    large?: string | null
  }
  bannerImage?: string | null
  averageScore?: number | null
  chapters?: number | null
  status?: string | null
  genres?: string[] | null
  description?: string | null
  staff?: {
    edges?: Array<{
      role?: string | null
      node?: {
        name?: {
          full?: string | null
        } | null
      } | null
    }> | null
  } | null
}

const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co'

const ANILIST_MEDIA_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge large }
  bannerImage
  averageScore
  chapters
  status
  genres
  description(asHtml: false)
  staff(perPage: 4, sort: [RELEVANCE]) {
    edges {
      role
      node {
        name { full }
      }
    }
  }
`

const TRENDING_MANGA_QUERY = `
  query ($perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(type: MANGA, sort: [TRENDING_DESC, POPULARITY_DESC], isAdult: false) {
        ${ANILIST_MEDIA_FIELDS}
      }
    }
  }
`

const SEARCH_MANGA_QUERY = `
  query ($search: String, $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(type: MANGA, search: $search, sort: [POPULARITY_DESC], isAdult: false) {
        ${ANILIST_MEDIA_FIELDS}
      }
    }
  }
`

const MANGA_BY_ID_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: MANGA, isAdult: false) {
      ${ANILIST_MEDIA_FIELDS}
    }
  }
`

/**
 * Strip HTML tags and normalize basic entities from AniList synopses.
 */
export function stripHtmlTags(raw?: string | null): string {
  if (!raw) return ''
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&rsquo;|&#039;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '...')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function mapAniListStatus(status?: string | null): string {
  switch (status) {
    case 'FINISHED':
      return 'Hoàn Thành'
    case 'RELEASING':
      return 'Đang Phát Hành'
    case 'HIATUS':
      return 'Tạm Ngưng'
    default:
      return 'Cập Nhật'
  }
}

function extractAuthorName(staff?: AniListMangaDto['staff']): string {
  const edges = staff?.edges
  if (!Array.isArray(edges) || edges.length === 0) return 'AniList Mangaka'

  const preferred = edges.find((edge) => {
    const role = (edge.role || '').toLowerCase()
    return role.includes('story & art') || role.includes('story') || role.includes('original')
  })
  return preferred?.node?.name?.full?.trim() || edges[0]?.node?.name?.full?.trim() || 'AniList Mangaka'
}

/**
 * Normalize an AniList manga GraphQL item into the reader's MangaSeries shape.
 */
export function normalizeAniListManga(media: AniListMangaDto): MangaSeries | null {
  if (!media.id) return null

  const title =
    media.title?.english?.trim() || media.title?.romaji?.trim() || media.title?.native?.trim()
  if (!title) return null

  const coverUrl = media.coverImage?.extraLarge || media.coverImage?.large
  if (!coverUrl) return null

  const bannerOrCover = media.bannerImage || coverUrl
  const secondaryCover = media.coverImage?.large || coverUrl
  const cleanDescription =
    stripHtmlTags(media.description) ||
    `${title} — Tác phẩm Manga/Webtoon nổi bật được đồng bộ trực tiếp từ AniList API.`
  const totalChapters = media.chapters && media.chapters > 0 ? media.chapters : 120
  const author = extractAuthorName(media.staff)
  const genres = Array.isArray(media.genres) && media.genres.length > 0 ? media.genres.slice(0, 3) : ['Manga']
  const rating =
    typeof media.averageScore === 'number' && media.averageScore > 0
      ? Number((media.averageScore / 10).toFixed(1))
      : 8.4

  return {
    id: `anilist-${media.id}`,
    title,
    originalTitle: media.title?.native?.trim() || media.title?.romaji?.trim() || title,
    author,
    genre: genres,
    rating,
    status: mapAniListStatus(media.status),
    coverUrl,
    description: cleanDescription,
    totalChapters,
    currentChapter: totalChapters,
    chapterTitle: `Tập Mới Nhất (${genres[0]})`,
    pages: [
      {
        pageNumber: 1,
        imageUrl: bannerOrCover,
        caption: `Trang Bìa & Thế Giới: ${title} (${author})`,
      },
      {
        pageNumber: 2,
        imageUrl: coverUrl,
        caption: cleanDescription.slice(0, 180) + (cleanDescription.length > 180 ? '...' : ''),
      },
      {
        pageNumber: 3,
        imageUrl: secondaryCover,
        caption: `Thể loại ${genres.join(' · ')} — Đánh giá ${rating}/10 trên AniList`,
      },
    ],
  }
}

async function queryAniListManga(
  query: string,
  variables: Record<string, unknown>
): Promise<MangaSeries[]> {
  try {
    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    })
    if (!res.ok) return []

    const json = (await res.json()) as {
      data?: { Page?: { media?: AniListMangaDto[] }; Media?: AniListMangaDto }
    }
    const items = json?.data?.Page?.media ?? (json?.data?.Media ? [json.data.Media] : undefined)
    if (!Array.isArray(items)) return []

    return items
      .map((item) => normalizeAniListManga(item))
      .filter((series): series is MangaSeries => series !== null)
  } catch (err) {
    console.warn('[ComicApiService]: AniList GraphQL request failed:', err)
    return []
  }
}

/**
 * Fetch trending & popular Manga/Webtoon series live from AniList GraphQL API.
 */
export async function fetchTrendingComicsApi(limit = 16): Promise<MangaSeries[]> {
  const safeLimit = Math.max(4, Math.min(30, limit))
  return queryAniListManga(TRENDING_MANGA_QUERY, { perPage: safeLimit })
}

/**
 * Search Manga/Webtoon series dynamically via AniList GraphQL API.
 */
export async function searchComicsViaApi(keyword: string, limit = 12): Promise<MangaSeries[]> {
  const clean = keyword.trim()
  if (clean.length < 2) return []
  const safeLimit = Math.max(4, Math.min(24, limit))
  return queryAniListManga(SEARCH_MANGA_QUERY, { search: clean, perPage: safeLimit })
}

export async function fetchComicByAniListId(id: number): Promise<MangaSeries | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null
  const results = await queryAniListManga(MANGA_BY_ID_QUERY, { id })
  return results[0] ?? null
}
