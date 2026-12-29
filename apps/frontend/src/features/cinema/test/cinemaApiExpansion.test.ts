import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  fetchKKPhimSingleMovies,
  fetchKKPhimSeriesMovies,
  fetchKKPhimAnimeMovies,
  searchKKPhimMovies,
  fetchTheatricalMovies,
  fetchKKPhimCuratedCollections,
} from '../services/cinemaService'
import { API_FETCHED_MOVIES } from '../data/apiFetchedMovies'

describe('Cinema External API Expansion & Snapshot Verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('API_FETCHED_MOVIES snapshot contains real KKPhim titles with valid HLS m3u8 streams and episodes', () => {
    expect(API_FETCHED_MOVIES.length).toBeGreaterThanOrEqual(12)

    for (const movie of API_FETCHED_MOVIES) {
      expect(movie.id).toMatch(/^kk-api-/)
      expect(movie.slug).toBeTruthy()
      expect(movie.streamSource).toBe('kkphim')
      expect(movie.videoStreamUrl).toContain('.m3u8')
      expect(movie.episodes && movie.episodes.length).toBeGreaterThan(0)
      expect(movie.posterUrl).toContain('https://phimimg.com/')
      expect(movie.backdropUrl).toContain('https://phimimg.com/')
    }
  })

  it('fetchKKPhimSingleMovies fetches /v1/api/danh-sach/phim-le and handles null thumb_url safely', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        status: true,
        data: {
          items: [
            {
              name: 'Cô Dâu Ma',
              origin_name: 'The Bride',
              slug: 'co-dau-ma',
              poster_url: 'uploads/movies/20261128/co-dau-ma-poster.webp',
              thumb_url: null,
              year: 2025,
              time: '96 phút',
              country: [{ slug: 'viet-nam', name: 'Việt Nam' }],
              category: [{ slug: 'kinh-di', name: 'Kinh Dị' }],
            },
          ],
        },
      }),
    } as Response)

    const items = await fetchKKPhimSingleMovies(1)
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/v1/api/danh-sach/phim-le?page=1'))
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe('kk-le-co-dau-ma')
    expect(items[0].posterUrl).toBe('https://phimimg.com/uploads/movies/20261128/co-dau-ma-poster.webp')
    expect(items[0].backdropUrl).toBe(items[0].posterUrl)
    expect(items[0].isVietnamese).toBe(true)
    expect(items[0].genres).toContain('horror')
  })

  it('fetchKKPhimSeriesMovies fetches /v1/api/danh-sach/phim-bo and normalizes genres', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          items: [
            {
              name: 'Văn Vũ Vương',
              origin_name: 'Sword & Silence',
              slug: 'van-vu-vuong',
              poster_url: 'uploads/movies/20261115/van-vu-vuong-poster.webp',
              thumb_url: 'uploads/movies/20261115/van-vu-vuong-thumb.webp',
              year: 2026,
              time: '70 phút/tập',
              country: [{ slug: 'han-quoc', name: 'Hàn Quốc' }],
              category: [{ slug: 'hanh-dong' }, { slug: 'tam-ly' }],
            },
          ],
        },
      }),
    } as Response)

    const series = await fetchKKPhimSeriesMovies(1)
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/v1/api/danh-sach/phim-bo?page=1'))
    expect(series).toHaveLength(1)
    expect(series[0].id).toBe('kk-bo-van-vu-vuong')
    expect(series[0].genres).toEqual(['action', 'drama'])
    expect(series[0].duration).toBe('70 phút/tập')
  })

  it('fetchKKPhimAnimeMovies fetches /v1/api/danh-sach/hoat-hinh and marks anime flags', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          items: [
            {
              name: 'Tiên Nghịch',
              origin_name: 'Renegade Immortal',
              slug: 'tien-nghich',
              poster_url: 'uploads/movies/20260720/tien-nghich-poster.webp',
              thumb_url: 'uploads/movies/20260720/tien-nghich-thumb.webp',
              year: 2023,
              category: [{ slug: 'hoat-hinh' }, { slug: 'phieu-luu' }],
            },
          ],
        },
      }),
    } as Response)

    const anime = await fetchKKPhimAnimeMovies(1)
    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/v1/api/danh-sach/hoat-hinh?page=1'))
    expect(anime).toHaveLength(1)
    expect(anime[0].id).toBe('kk-anime-tien-nghich')
    expect(anime[0].isAnimeTheatrical).toBe(true)
    expect(anime[0].genres).toContain('animation')
  })

  it('builds Korean romance and Vietnamese comedy, Tet, and history collections from provider metadata', async () => {
    const makeItem = (
      name: string,
      slug: string,
      countrySlug: string,
      categorySlugs: string[],
    ) => ({
      name,
      origin_name: name,
      slug,
      poster_url: `uploads/${slug}-poster.jpg`,
      thumb_url: `uploads/${slug}-backdrop.jpg`,
      year: 2024,
      country: [{ slug: countrySlug }],
      category: categorySlugs.map((categorySlug) => ({ slug: categorySlug })),
    })

    const koreanRomance = makeItem('Tình Đầu Khó Nói', 'tinh-dau-kho-noi', 'han-quoc', ['tinh-cam'])
    const koreanAction = makeItem('Hành Động Hàn', 'hanh-dong-han', 'han-quoc', ['hanh-dong'])
    const vietnameseComedy = makeItem('30 Chưa Phải Tết', '30-chua-phai-tet', 'viet-nam', ['hai-huoc'])
    const vietnameseHistory = makeItem('Địa Đạo', 'dia-dao', 'viet-nam', ['chien-tranh', 'lich-su'])
    const vietnameseTet = makeItem('Tết Mùa Thương Nhớ', 'tet-mua-thuong-nho', 'viet-nam', ['tinh-cam'])
    const foreignTet = makeItem('Tet Story', 'tet-story', 'han-quoc', ['tinh-cam'])

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      const items = url.includes('/quoc-gia/han-quoc')
        ? [koreanRomance, koreanAction]
        : url.includes('/tim-kiem?keyword=tet')
          ? [vietnameseTet, foreignTet]
          : url.includes('/the-loai/')
            ? [vietnameseHistory]
            : [vietnameseComedy, vietnameseHistory]

      return { ok: true, json: async () => ({ data: { items } }) } as Response
    })

    const collections = await fetchKKPhimCuratedCollections()

    expect(fetchSpy).toHaveBeenCalledWith(expect.stringContaining('/v1/api/quoc-gia/han-quoc?page=1'))
    expect(collections.koreanRomance.map((movie) => movie.slug)).toEqual(['tinh-dau-kho-noi'])
    expect(collections.vietnameseComedy.map((movie) => movie.slug)).toEqual(['30-chua-phai-tet'])
    expect(collections.vietnameseTet.map((movie) => movie.slug)).toEqual(['tet-mua-thuong-nho'])
    expect(collections.vietnameseHistory.map((movie) => movie.slug)).toEqual(['dia-dao'])
    expect(collections.vietnameseComedy[0].genres).toContain('vietnamese-comedy')
    expect(collections.vietnameseHistory[0].isVietnamese).toBe(true)
  })

  it('searchKKPhimMovies skips short queries (< 2 chars) and encodes valid search requests', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          items: [
            {
              name: 'Spider-Man: Brand New Day',
              slug: 'nguoi-nhen-khoi-dau-moi',
              poster_url: 'uploads/movies/spider-poster.webp',
              thumb_url: 'uploads/movies/spider-thumb.webp',
              year: 2026,
            },
          ],
        },
      }),
    } as Response)

    const emptyRes = await searchKKPhimMovies('a')
    expect(emptyRes).toEqual([])
    expect(fetchSpy).not.toHaveBeenCalled()

    const results = await searchKKPhimMovies('Spider Man')
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/v1/api/tim-kiem?keyword=Spider%20Man&limit=12')
    )
    expect(results).toHaveLength(1)
    expect(results[0].id).toBe('kk-search-nguoi-nhen-khoi-dau-moi')
  })

  it('returns empty arrays gracefully when external movie API fails or times out', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network offline'))

    const [single, series, anime, search, theatrical] = await Promise.all([
      fetchKKPhimSingleMovies(),
      fetchKKPhimSeriesMovies(),
      fetchKKPhimAnimeMovies(),
      searchKKPhimMovies('Doraemon'),
      fetchTheatricalMovies(),
    ])

    expect(single).toEqual([])
    expect(series).toEqual([])
    expect(anime).toEqual([])
    expect(search).toEqual([])
    expect(theatrical).toEqual([])
  })
})
