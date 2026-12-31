import React, { createContext, useState, useEffect, useCallback, useMemo, useRef } from 'react'
import type { MovieItem, CinemaViewTab } from '../types/cinema'
import { CINEMA_MOVIES } from '../data/moviesData'
import { API_FETCHED_MOVIES } from '../data/apiFetchedMovies'
import {
  OFFICIAL_VIETNAMESE_THEATRICAL_MOVIES,
  OFFICIAL_ACTION_THRILLER_MOVIES,
  OFFICIAL_THEATRICAL_ANIME_MOVIES,
  fetchDynamicOfficialTheatrical,
} from '../services/officialMovieService'
import {
  fetchTMDbTrendingMovies,
  fetchKKPhimVietnameseMovies,
  fetchKKPhimSingleMovies,
  fetchKKPhimSeriesMovies,
  fetchKKPhimAnimeMovies,
  fetchKKPhimAnimationMovies,
  searchKKPhimMovies,
  fetchKKPhimStreamDetails,
  fetchTheatricalMovies,
  fetchTMDbNowPlayingVietnam,
  fetchBackendLiveMovies,
  fetchTMDbTrailerKey,
  fetchKKPhimCuratedCollections,
} from '../services/cinemaService'
import { SITE_CONFIG } from '@/config'
import {
  clearPendingCinemaResume,
  getCinemaResumeRecord,
  getPendingCinemaResume,
} from '@/services/continueExperienceStorage'

const WATCHLIST_STORAGE_KEY = SITE_CONFIG.storageKeys.cinemaWatchlist || 'kietfolio_cinema_watchlist'
const CURTAIN_SEEN_SESSION_KEY = SITE_CONFIG.storageKeys.cinemaCurtainSeen || 'kietfolio_cinema_curtain_seen'

interface CinemaContextValue {
  movies: MovieItem[]
  activeMovie: MovieItem | null
  playingMovie: MovieItem | null
  watchlist: string[]
  searchQuery: string
  selectedGenre: string
  activeTab: CinemaViewTab
  isCurtainIntroActive: boolean
  hasSeenCurtainIntro: boolean
  isLoadingRemoteMovies: boolean
  isConnectingStream: boolean
  isPlayingTrailer: boolean
  refreshCatalog: () => Promise<void>
  searchRemoteMovies: (keyword: string) => Promise<void>
  openMovieDetail: (movie: MovieItem) => void
  closeMovieDetail: () => void
  playMovie: (movie: MovieItem, options?: { isTrailer?: boolean }) => Promise<void> | void
  closePlayer: () => void
  toggleWatchlist: (movieId: string) => void
  isInWatchlist: (movieId: string) => boolean
  setSearchQuery: (query: string) => void
  setSelectedGenre: (genre: string) => void
  setActiveTab: (tab: CinemaViewTab) => void
  triggerCurtainReplay: () => void
  skipCurtainIntro: () => void
  finishCurtainIntro: () => void
}

const CinemaContext = createContext<CinemaContextValue | undefined>(undefined)

function mergeUniqueMovies(existingMovies: MovieItem[], incomingGroups: MovieItem[][]): MovieItem[] {
  const map = new Map<string, MovieItem>()
  const slugToId = new Map<string, string>()
  const titleToId = new Map<string, string>()

  const addMovie = (m: MovieItem) => {
    if (!m || !m.title) return
    const normSlug = (m.slug || '').toLowerCase().trim()
    const normTitle = (m.title || '').toLowerCase().trim()

    const existingId =
      (normSlug && slugToId.get(normSlug)) ||
      (normTitle && titleToId.get(normTitle)) ||
      (map.has(m.id) ? m.id : null)

    if (existingId) {
      const existing = map.get(existingId)
      if (existing) {
        map.set(existingId, {
          ...existing,
          genres: [...new Set([...existing.genres, ...m.genres])],
          videoStreamUrl: existing.videoStreamUrl || m.videoStreamUrl,
          trailerUrl: existing.trailerUrl || m.trailerUrl,
          youtubeKey: existing.youtubeKey || m.youtubeKey,
          episodes:
            existing.episodes && existing.episodes.length > 0 ? existing.episodes : m.episodes,
        })
      }
      return
    }

    map.set(m.id, m)
    if (normSlug) slugToId.set(normSlug, m.id)
    if (normTitle) titleToId.set(normTitle, m.id)
  }

  for (const group of incomingGroups) {
    for (const m of group) {
      addMovie(m)
    }
  }
  for (const m of existingMovies) {
    addMovie(m)
  }

  return Array.from(map.values())
}

export const CinemaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const refreshInFlightRef = useRef(false)
  const lastCatalogRefreshAtRef = useRef(0)
  const [movies, setMovies] = useState<MovieItem[]>(() => [
    ...OFFICIAL_VIETNAMESE_THEATRICAL_MOVIES,
    ...OFFICIAL_ACTION_THRILLER_MOVIES,
    ...OFFICIAL_THEATRICAL_ANIME_MOVIES,
    ...API_FETCHED_MOVIES,
    ...CINEMA_MOVIES,
  ])
  const [activeMovie, setActiveMovie] = useState<MovieItem | null>(null)
  const [playingMovie, setPlayingMovie] = useState<MovieItem | null>(null)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [selectedGenre, setSelectedGenre] = useState<string>('all')
  const [activeTab, setActiveTab] = useState<CinemaViewTab>('all')
  const [isLoadingRemoteMovies, setIsLoadingRemoteMovies] = useState<boolean>(false)
  const [isConnectingStream, setIsConnectingStream] = useState<boolean>(false)
  const [isPlayingTrailer, setIsPlayingTrailer] = useState<boolean>(false)

  // Check session storage for curtain animation flag
  const [hasSeenCurtainIntro, setHasSeenCurtainIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    try {
      return sessionStorage.getItem(CURTAIN_SEEN_SESSION_KEY) === 'true'
    } catch {
      return false
    }
  })

  // Start with curtain active only if not seen in current session
  const [isCurtainIntroActive, setIsCurtainIntroActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return sessionStorage.getItem(CURTAIN_SEEN_SESSION_KEY) !== 'true'
    } catch {
      return true
    }
  })

  // Watchlist persisted in localStorage
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const stored = localStorage.getItem(WATCHLIST_STORAGE_KEY)
      return stored ? JSON.parse(stored) : ['cybernetic-odyssey', 'interstellar-logistics']
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist))
    } catch {
      // Ignore storage write errors
    }
  }, [watchlist])

  // =========================================================================
  // HYBRID DATA LOADER: TMDb API 4K Metadata + KKPhim Stream + PostgreSQL Backend
  // =========================================================================
  const refreshCatalog = useCallback(async () => {
    if (refreshInFlightRef.current) return
    refreshInFlightRef.current = true
    lastCatalogRefreshAtRef.current = Date.now()
    setIsLoadingRemoteMovies(true)
    try {
      const [
        tmdbTrending,
        kkphimVietnamese,
        theatricalKk,
        kkphimSingle,
        kkphimSinglePage2,
        kkphimSinglePage3,
        kkphimSeries,
        kkphimSeriesPage2,
        kkphimAnime,
        kkphimAnimePage2,
        kkphimAnimePage3,
        kkphimAnimePage4,
        kkphimAnimePage5,
        kkphimAnimation,
        kkphimAnimationPage2,
        kkphimAnimationPage3,
        tmdbTheatrical,
        officialVnTheatrical,
        backendLive,
        curatedCollections,
      ] = await Promise.allSettled([
        fetchTMDbTrendingMovies(),
        fetchKKPhimVietnameseMovies(),
        fetchTheatricalMovies(),
        fetchKKPhimSingleMovies(1),
        fetchKKPhimSingleMovies(2),
        fetchKKPhimSingleMovies(3),
        fetchKKPhimSeriesMovies(1),
        fetchKKPhimSeriesMovies(2),
        fetchKKPhimAnimeMovies(1),
        fetchKKPhimAnimeMovies(2),
        fetchKKPhimAnimeMovies(3),
        fetchKKPhimAnimeMovies(4),
        fetchKKPhimAnimeMovies(5),
        fetchKKPhimAnimationMovies(1),
        fetchKKPhimAnimationMovies(2),
        fetchKKPhimAnimationMovies(3),
        fetchTMDbNowPlayingVietnam(),
        fetchDynamicOfficialTheatrical(),
        fetchBackendLiveMovies(),
        fetchKKPhimCuratedCollections(),
      ])

      const fulfilled = (res: PromiseSettledResult<MovieItem[]>) =>
        res.status === 'fulfilled' ? res.value : []
      const curated = curatedCollections.status === 'fulfilled'
        ? curatedCollections.value
        : { koreanRomance: [], vietnameseComedy: [], vietnameseTet: [], vietnameseHistory: [] }

      setMovies((prev) =>
        mergeUniqueMovies(prev, [
          curated.koreanRomance,
          curated.vietnameseComedy,
          curated.vietnameseTet,
          curated.vietnameseHistory,
          OFFICIAL_THEATRICAL_ANIME_MOVIES,
          OFFICIAL_ACTION_THRILLER_MOVIES,
          fulfilled(officialVnTheatrical),
          OFFICIAL_VIETNAMESE_THEATRICAL_MOVIES,
          API_FETCHED_MOVIES,
          fulfilled(backendLive),
          fulfilled(theatricalKk),
          fulfilled(tmdbTheatrical),
          fulfilled(tmdbTrending),
          fulfilled(kkphimSingle),
          fulfilled(kkphimSinglePage2),
          fulfilled(kkphimSinglePage3),
          fulfilled(kkphimSeries),
          fulfilled(kkphimSeriesPage2),
          fulfilled(kkphimAnime),
          fulfilled(kkphimAnimePage2),
          fulfilled(kkphimAnimePage3),
          fulfilled(kkphimAnimePage4),
          fulfilled(kkphimAnimePage5),
          fulfilled(kkphimAnimation),
          fulfilled(kkphimAnimationPage2),
          fulfilled(kkphimAnimationPage3),
          fulfilled(kkphimVietnamese),
        ])
      )
    } catch (err) {
      console.warn('[CinemaProvider]: Error fetching remote cinema catalog:', err)
    } finally {
      refreshInFlightRef.current = false
      setIsLoadingRemoteMovies(false)
    }
  }, [])

  const searchRemoteMovies = useCallback(async (keyword: string) => {
    const clean = keyword.trim()
    if (clean.length < 2) return
    setIsLoadingRemoteMovies(true)
    try {
      const results = await searchKKPhimMovies(clean)
      if (results.length > 0) {
        setMovies((prev) => mergeUniqueMovies(prev, [prev, results]))
      }
    } catch (err) {
      console.warn('[CinemaProvider]: Live movie API search failed:', err)
    } finally {
      setIsLoadingRemoteMovies(false)
    }
  }, [])

  // Initial fetch and automatic background synchronization
  useEffect(() => {
    refreshCatalog()

    // Refresh while this catalog is open, skipping hidden tabs and overlapping requests.
    const AUTO_REFRESH_INTERVAL_MS = 15 * 60 * 1000
    const timer = setInterval(() => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCatalogRefreshAtRef.current >= AUTO_REFRESH_INTERVAL_MS
      ) {
        void refreshCatalog()
      }
    }, AUTO_REFRESH_INTERVAL_MS)

    // Refresh once when a visitor returns after the catalog may have become stale.
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastCatalogRefreshAtRef.current > 5 * 60 * 1000
      ) {
        void refreshCatalog()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshCatalog])

  const openMovieDetail = useCallback((movie: MovieItem) => {
    setActiveMovie(movie)
  }, [])

  const closeMovieDetail = useCallback(() => {
    setActiveMovie(null)
  }, [])

  /**
   * Hybrid In-Web Player Launcher:
   * - Immediately sets playingMovie for instantaneous player opening without latency
   * - If movie has a KKPhim slug, asynchronously enriches with m3u8 playlist & episodes
   */
  const playMovie = useCallback((movie: MovieItem, options?: { isTrailer?: boolean }) => {
    // 1. Immediately open player with base movie data and record trailer mode
    setIsPlayingTrailer(Boolean(options?.isTrailer))
    const resumeRecord = options?.isTrailer ? undefined : getCinemaResumeRecord(movie.id)
    const playableMovie = resumeRecord
      ? { ...movie, currentEpisodeIndex: resumeRecord.episodeIndex ?? 0 }
      : movie
    setPlayingMovie(playableMovie)

    // 2. If movie has a slug and user is playing full movie, enrich stream asynchronously
    if (playableMovie.slug && !options?.isTrailer && (!playableMovie.episodes || playableMovie.episodes.length === 0)) {
      setIsConnectingStream(true)
      fetchKKPhimStreamDetails(playableMovie.slug)
        .then((details) => {
          if (details && details.videoStreamUrl) {
            const enrichedMovie: MovieItem = {
              ...playableMovie,
              videoStreamUrl: details.videoStreamUrl,
              episodes: details.episodes,
              streamSource: 'kkphim',
            }
            setMovies((prev) =>
              prev.map((m) => (m.id === playableMovie.id ? enrichedMovie : m))
            )
            setPlayingMovie((current) => (current?.id === playableMovie.id ? enrichedMovie : current))
          }
        })
        .catch((err) => {
          console.warn('[CinemaProvider]: Could not fetch KKPhim stream details, using in-web fallback:', err)
        })
        .finally(() => {
          setIsConnectingStream(false)
        })
    }

    // 3. If movie has a tmdbId and lacks an 11-char youtubeKey, enrich trailer key from TMDb
    if (playableMovie.tmdbId && !playableMovie.youtubeKey) {
      fetchTMDbTrailerKey(playableMovie.tmdbId)
        .then((key) => {
          if (key) {
            const enrichedMovie: MovieItem = {
              ...playableMovie,
              youtubeKey: key,
              trailerUrl: `https://www.youtube.com/watch?v=${key}`,
            }
            setMovies((prev) =>
              prev.map((m) => (m.id === playableMovie.id ? enrichedMovie : m))
            )
            setPlayingMovie((current) => (current?.id === playableMovie.id ? enrichedMovie : current))
          }
        })
        .catch(() => {})
    }
  }, [])

  const closePlayer = useCallback(() => {
    setPlayingMovie(null)
    setIsPlayingTrailer(false)
  }, [])

  useEffect(() => {
    if (isCurtainIntroActive) return
    const pendingMovieId = getPendingCinemaResume()
    if (!pendingMovieId) return
    const movie = movies.find((item) => item.id === pendingMovieId)
    if (!movie) return
    clearPendingCinemaResume()
    playMovie(movie)
  }, [isCurtainIntroActive, movies, playMovie])

  const toggleWatchlist = useCallback((movieId: string) => {
    setWatchlist((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    )
  }, [])

  const isInWatchlist = useCallback(
    (movieId: string) => {
      return watchlist.includes(movieId)
    },
    [watchlist]
  )

  const triggerCurtainReplay = useCallback(() => {
    setIsCurtainIntroActive(true)
  }, [])

  const skipCurtainIntro = useCallback(() => {
    setIsCurtainIntroActive(false)
    setHasSeenCurtainIntro(true)
    try {
      sessionStorage.setItem(CURTAIN_SEEN_SESSION_KEY, 'true')
    } catch {
      // ignore
    }
  }, [])

  const finishCurtainIntro = useCallback(() => {
    setIsCurtainIntroActive(false)
    setHasSeenCurtainIntro(true)
    try {
      sessionStorage.setItem(CURTAIN_SEEN_SESSION_KEY, 'true')
    } catch {
      // ignore
    }
  }, [])

  const contextValue = useMemo<CinemaContextValue>(
    () => ({
      movies,
      activeMovie,
      playingMovie,
      watchlist,
      searchQuery,
      selectedGenre,
      activeTab,
      isCurtainIntroActive,
      hasSeenCurtainIntro,
      isLoadingRemoteMovies,
      isConnectingStream,
      isPlayingTrailer,
      refreshCatalog,
      searchRemoteMovies,
      openMovieDetail,
      closeMovieDetail,
      playMovie,
      closePlayer,
      toggleWatchlist,
      isInWatchlist,
      setSearchQuery,
      setSelectedGenre,
      setActiveTab,
      triggerCurtainReplay,
      skipCurtainIntro,
      finishCurtainIntro,
    }),
    [
      movies,
      activeMovie,
      playingMovie,
      watchlist,
      searchQuery,
      selectedGenre,
      activeTab,
      isCurtainIntroActive,
      hasSeenCurtainIntro,
      isLoadingRemoteMovies,
      isConnectingStream,
      isPlayingTrailer,
      refreshCatalog,
      searchRemoteMovies,
      openMovieDetail,
      closeMovieDetail,
      playMovie,
      closePlayer,
      toggleWatchlist,
      isInWatchlist,
      triggerCurtainReplay,
      skipCurtainIntro,
      finishCurtainIntro,
    ]
  )

  return <CinemaContext.Provider value={contextValue}>{children}</CinemaContext.Provider>
}

export { CinemaContext }
export type { CinemaContextValue }
