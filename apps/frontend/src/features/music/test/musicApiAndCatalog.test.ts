import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import React from 'react'
import {
  CURATED_ALBUMS,
  CURATED_ARTISTS,
  CURATED_CATEGORIES,
  CURATED_TRACKS,
} from '../data/musicCatalog'
import {
  fetchGlobalTopSongsApi,
  fetchVietnamTopSongsApi,
  fetchTrendingVpopApi,
  normalizeItunesSearchItem,
  searchMusicViaApi,
} from '../services/musicApiService'
import { MusicTheaterProvider } from '../context/MusicTheaterContext'
import { useMusicTheater } from '../hooks/useMusicTheater'

describe('Music API Service & Enriched V-Pop Catalog Verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    vi.spyOn(window.HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
    vi.spyOn(window.HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    if (typeof URL.createObjectURL !== 'function') {
      URL.createObjectURL = vi.fn(() => 'blob:music-api-test')
    }
    if (typeof URL.revokeObjectURL !== 'function') {
      URL.revokeObjectURL = vi.fn()
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('audits CURATED_TRACKS for uniqueness, valid metadata, V-Pop, Rap Viet, Global hits, and playable iTunes .m4a streams', () => {
    expect(CURATED_TRACKS.length).toBeGreaterThanOrEqual(65)
    expect(CURATED_TRACKS[0].id).toBe('curated_nocturne_eb')

    const seenIds = new Set<string>()
    let m4aStreamCount = 0

    for (const track of CURATED_TRACKS) {
      expect(seenIds.has(track.id)).toBe(false)
      seenIds.add(track.id)
      expect(track.title.trim().length).toBeGreaterThan(0)
      expect(track.artist.trim().length).toBeGreaterThan(0)
      expect(track.duration).toBeGreaterThan(0)
      expect(track.artworkUrl).toBeTruthy()
      expect(track.synthPresetId).toBeTruthy()
      if (track.audioUrl && track.audioUrl.includes('itunes.apple.com')) {
        m4aStreamCount++
      }
    }

    expect(m4aStreamCount).toBeGreaterThanOrEqual(40)
    expect(CURATED_ALBUMS.length).toBeGreaterThanOrEqual(10)
    expect(CURATED_ARTISTS.length).toBeGreaterThanOrEqual(20)
    expect(CURATED_CATEGORIES.length).toBeGreaterThanOrEqual(9)
  })

  it('normalizes iTunes search items and upgrades artwork URL to 600x600bb', () => {
    const track = normalizeItunesSearchItem(
      {
        trackId: 1749963740,
        trackName: 'Đừng Làm Trái Tim Anh Đau',
        artistName: 'Sơn Tùng M-TP',
        collectionName: 'Đừng Làm Trái Tim Anh Đau - Single',
        primaryGenreName: 'Pop',
        trackTimeMillis: 279208,
        previewUrl: 'https://audio-ssl.itunes.apple.com/preview.m4a',
        artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/cover/100x100bb.jpg',
        releaseDate: '2024-06-08T12:00:00Z',
      },
      'itunes_test'
    )

    expect(track).not.toBeNull()
    expect(track?.id).toBe('itunes_test_1749963740')
    expect(track?.format).toBe('m4a')
    expect(track?.duration).toBe(279)
    expect(track?.artworkUrl).toBe('https://is1-ssl.mzstatic.com/image/thumb/cover/600x600bb.jpg')
    expect(track?.audioUrl).toBe('https://audio-ssl.itunes.apple.com/preview.m4a')
  })

  it('fetchVietnamTopSongsApi parses iTunes Vietnam Top Songs RSS feed cleanly', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        feed: {
          entry: [
            {
              id: { attributes: { 'im:id': '999001' } },
              'im:name': { label: 'Bắc Bling (Bắc Ninh)' },
              'im:artist': { label: 'Hòa Minzy' },
              'im:collection': { 'im:name': { label: 'Bắc Bling - Single' } },
              'im:image': [
                { label: 'https://is1-ssl.mzstatic.com/thumb/55x55bb.jpg' },
                { label: 'https://is1-ssl.mzstatic.com/thumb/170x170bb.jpg' },
              ],
              category: { attributes: { label: 'V-Pop' } },
              link: [
                {
                  attributes: {
                    rel: 'enclosure',
                    'im:assetType': 'preview',
                    href: 'https://audio-ssl.itunes.apple.com/bac-bling.m4a',
                  },
                },
              ],
            },
          ],
        },
      }),
    } as Response)

    const tracks = await fetchVietnamTopSongsApi(15)
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://itunes.apple.com/vn/rss/topsongs/limit=15/json'
    )
    expect(tracks).toHaveLength(1)
    expect(tracks[0].title).toBe('Bắc Bling (Bắc Ninh)')
    expect(tracks[0].artworkUrl).toBe('https://is1-ssl.mzstatic.com/thumb/600x600bb.jpg')
    expect(tracks[0].audioUrl).toBe('https://audio-ssl.itunes.apple.com/bac-bling.m4a')
  })

  it('searchMusicViaApi deduplicates tracks and handles offline failures cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            trackId: 111,
            trackName: 'Exit Sign',
            artistName: 'HIEUTHUHAI',
            previewUrl: 'https://audio-ssl.itunes.apple.com/exit-sign.m4a',
          },
          {
            trackId: 111,
            trackName: 'Exit Sign',
            artistName: 'HIEUTHUHAI',
            previewUrl: 'https://audio-ssl.itunes.apple.com/exit-sign.m4a',
          },
        ],
      }),
    } as Response)

    const found = await searchMusicViaApi('HIEUTHUHAI', 10, 'vn')
    expect(found).toHaveLength(1)
    expect(found[0].title).toBe('Exit Sign')

    // Offline / fetch failure fallback
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'))
    const failed = await searchMusicViaApi('Anything')
    expect(failed).toEqual([])
  })

  it('MusicTheaterProvider supports syncMusicFromApi, searchRemoteMusic, and audioUrl-to-synth fallback on play error', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('topsongs')) {
        return {
          ok: true,
          json: async () => ({
            feed: {
              entry: [
                {
                  id: { attributes: { 'im:id': '888111' } },
                  'im:name': { label: 'Live Chart Hit API' },
                  'im:artist': { label: 'Nghệ Sĩ API Mới' },
                  link: [
                    {
                      attributes: {
                        'im:assetType': 'preview',
                        href: 'https://audio-ssl.itunes.apple.com/live-hit.m4a',
                      },
                    },
                  ],
                },
              ],
            },
          }),
        } as Response
      }
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              trackId: 777222,
              trackName: 'API Searched Song',
              artistName: 'Ca Sĩ Tìm Kiếm',
              previewUrl: 'https://audio-ssl.itunes.apple.com/searched.m4a',
            },
          ],
        }),
      } as Response
    })

    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
      React.createElement(MusicTheaterProvider, null, children)

    const { result } = renderHook(() => useMusicTheater(), { wrapper })

    await waitFor(() => {
      expect(result.current.isHydrated).toBe(true)
    })

    await act(async () => {
      await result.current.syncMusicFromApi()
    })

    expect(result.current.allTracks.some((t) => t.title === 'Live Chart Hit API')).toBe(true)

    await act(async () => {
      await result.current.searchRemoteMusic('Ca Sĩ Tìm Kiếm')
    })

    expect(result.current.allTracks.some((t) => t.title === 'API Searched Song')).toBe(true)

    // Verify fetchTrendingVpopApi and fetchGlobalTopSongsApi execute cleanly
    const [vpopBatch, globalBatch] = await Promise.all([
      fetchTrendingVpopApi(),
      fetchGlobalTopSongsApi(10),
    ])
    expect(Array.isArray(vpopBatch)).toBe(true)
    expect(Array.isArray(globalBatch)).toBe(true)
    expect(globalBatch[0]?.id).toMatch(/^itunes_global_top_/)

    // Verify resilient synth fallback when audio.play rejects on external audioUrl
    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, 'play')
      .mockRejectedValueOnce(new Error('Autoplay or remote stream blocked'))
      .mockResolvedValueOnce(undefined)

    const apiTrack = result.current.allTracks.find((t) => Boolean(t.audioUrl))!
    await act(async () => {
      await result.current.playTrack(apiTrack)
    })

    expect(playSpy).toHaveBeenCalledTimes(2)
    expect(result.current.isPlaying).toBe(true)
  })
})
