import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { LanguageProvider } from '@/context'
import { MANGA_CATALOG } from '../data/comicCatalog'
import {
  fetchTrendingComicsApi,
  normalizeAniListManga,
  searchComicsViaApi,
  stripHtmlTags,
} from '../services/comicApiService'
import { ComicReadingModal } from '../components/ComicReadingModal'

describe('Comic Catalog & AniList Manga API Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('audits expanded MANGA_CATALOG for uniqueness, real covers, and core test invariants', () => {
    expect(MANGA_CATALOG.length).toBeGreaterThanOrEqual(17)
    expect(MANGA_CATALOG[0].id).toBe('one-piece')
    expect(MANGA_CATALOG[0].pages.length).toBe(3)

    const seenIds = new Set<string>()
    for (const manga of MANGA_CATALOG) {
      expect(seenIds.has(manga.id)).toBe(false)
      seenIds.add(manga.id)
      expect(manga.title.trim().length).toBeGreaterThan(0)
      expect(manga.author.trim().length).toBeGreaterThan(0)
      expect(manga.coverUrl).toMatch(/^https?:\/\//)
      expect(manga.rating).toBeGreaterThan(0)
      expect(manga.rating).toBeLessThanOrEqual(10)
      expect(manga.pages.length).toBeGreaterThanOrEqual(2)
    }

    const titles = MANGA_CATALOG.map((m) => m.title)
    expect(titles.some((t) => /Chainsaw Man/i.test(t))).toBe(true)
    expect(titles.some((t) => /Jujutsu Kaisen/i.test(t))).toBe(true)
    expect(titles.some((t) => /Berserk/i.test(t))).toBe(true)
    expect(titles.some((t) => /Omniscient Reader/i.test(t))).toBe(true)
  })

  it('stripHtmlTags & normalizeAniListManga convert AniList GraphQL records cleanly', () => {
    expect(stripHtmlTags('Hello<br><br><i>World</i> &quot;One Piece&quot;')).toBe(
      'Hello World "One Piece"'
    )

    const series = normalizeAniListManga({
      id: 119257,
      title: {
        romaji: 'Jeonjijeok Dokja Sijeom',
        english: 'Omniscient Reader',
        native: '전지적 독자 시점',
      },
      coverImage: {
        extraLarge: 'https://s4.anilist.co/cover-xl.jpg',
        large: 'https://s4.anilist.co/cover-lg.jpg',
      },
      bannerImage: 'https://s4.anilist.co/banner.jpg',
      averageScore: 86,
      chapters: 245,
      status: 'RELEASING',
      genres: ['Action', 'Adventure', 'Fantasy'],
      description: 'Dok-Ja becomes the sole reader surviving the apocalypse.<br><i>WEBTOON</i>',
      staff: {
        edges: [
          {
            role: 'Original Story',
            node: { name: { full: 'Singsyong' } },
          },
        ],
      },
    })

    expect(series).not.toBeNull()
    expect(series?.id).toBe('anilist-119257')
    expect(series?.title).toBe('Omniscient Reader')
    expect(series?.author).toBe('Singsyong')
    expect(series?.rating).toBe(8.6)
    expect(series?.status).toBe('Đang Phát Hành')
    expect(series?.pages).toHaveLength(3)
  })

  it('fetchTrendingComicsApi and searchComicsViaApi fetch and normalize AniList responses', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          Page: {
            media: [
              {
                id: 999111,
                title: { romaji: 'Blue Lock', english: 'Blue Lock', native: 'ブルーロック' },
                coverImage: {
                  extraLarge: 'https://s4.anilist.co/bluelock-xl.jpg',
                  large: 'https://s4.anilist.co/bluelock-lg.jpg',
                },
                bannerImage: 'https://s4.anilist.co/bluelock-banner.jpg',
                averageScore: 83,
                chapters: 290,
                status: 'RELEASING',
                genres: ['Sports', 'Action'],
                description: 'Three hundred strikers compete to become Japan best forward.',
                staff: {
                  edges: [{ role: 'Story', node: { name: { full: 'Muneyuki Kaneshiro' } } }],
                },
              },
            ],
          },
        },
      }),
    } as Response)

    const trending = await fetchTrendingComicsApi(8)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(trending).toHaveLength(1)
    expect(trending[0].title).toBe('Blue Lock')

    const searched = await searchComicsViaApi('Blue Lock', 5)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(searched[0].author).toBe('Muneyuki Kaneshiro')
  })

  it('ComicReadingModal supports live AniList API search & sync inside the reader', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          Page: {
            media: [
              {
                id: 888222,
                title: { romaji: 'Frieren', english: 'Frieren: Beyond Journey End', native: '葬送のフリーレン' },
                coverImage: {
                  extraLarge: 'https://s4.anilist.co/frieren-xl.jpg',
                  large: 'https://s4.anilist.co/frieren-lg.jpg',
                },
                bannerImage: 'https://s4.anilist.co/frieren-banner.jpg',
                averageScore: 89,
                chapters: 140,
                status: 'RELEASING',
                genres: ['Adventure', 'Fantasy'],
                description: 'An elf mage reflects on human connections after defeating the Demon King.',
                staff: {
                  edges: [{ role: 'Story', node: { name: { full: 'Kanehito Yamada' } } }],
                },
              },
            ],
          },
        },
      }),
    } as Response)

    render(
      <LanguageProvider>
        <ComicReadingModal isOpen={true} onClose={() => {}} />
      </LanguageProvider>
    )

    const searchInput = screen.getByLabelText('Tìm kiếm truyện tranh')
    fireEvent.change(searchInput, { target: { value: 'Frieren' } })
    fireEvent.submit(searchInput.closest('form')!)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Frieren: Beyond Journey End/i })).toBeTruthy()
    })
  })
})
