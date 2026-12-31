import React, { createContext, useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react'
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
import { AuthContext } from '@/features/auth/context/authTypes'
import {
  cinemaPersonalApi,
  getMovieReference,
  MoviePersonalApiError,
  type MovieWatchProgress,
  type MovieWatchlistItem,
} from '../services/cinemaPersonalApi'
import {
  clearPendingCinemaResume,
  getCinemaResumeRecord,
  getPendingCinemaResume,
  saveCinemaResumeRecord,
} from '@/services/continueExperienceStorage'

const WATCHLIST_STORAGE_KEY = SITE_CONFIG.storageKeys.cinemaWatchlist || 'kietfolio_cinema_watchlist'
const CURTAIN_SEEN_SESSION_KEY = SITE_CONFIG.storageKeys.cinemaCurtainSeen || 'kietfolio_cinema_curtain_seen'

const getWatchlistStorageKey = (accountId: string | null) =>
  accountId ? `${WATCHLIST_STORAGE_KEY}:user:${accountId}` : WATCHLIST_STORAGE_KEY

function readStoredWatchlist(key: string): string[] | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value : null
  } catch {
    return null
  }
}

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
  saveWatchProgress: (movie: MovieItem, progressSeconds: number, durationSeconds: number, episodeIndex: number, force?: boolean) => void
  setSearchQuery: (query: string) => void
  setSelectedGenre: (genre: string) => void
  setActiveTab: (tab: CinemaViewTab) => void
  triggerCurtainReplay: () => void
  skipCurtainIntro: () => void
  finishCurtainIntro: () => void
}

function findCatalogMovie(movies: MovieItem[], item: Pick<MovieWatchProgress, 'id' | 'slug' | 'tmdbId'>): MovieItem | undefined {
  return movies.find((movie) =>
    movie.id === item.id ||
    movie.slug === item.slug ||
    (item.tmdbId !== null && item.tmdbId !== undefined && movie.tmdbId === item.tmdbId),
  )
}

function resolveWatchlistMovieId(item: MovieWatchlistItem, movies: MovieItem[]): string {
  return findCatalogMovie(movies, item)?.id ?? item.slug
}

function referenceFromMovieId(movieId: string, movies: MovieItem[]) {
  const movie = movies.find((item) => item.id === movieId || item.slug === movieId)
  if (movie) return getMovieReference(movie)
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(movieId)) {
    return { movieId }
  }
  return { slug: movieId }
}

function applyWatchProgress(movies: MovieItem[], progress: MovieWatchProgress[]): MovieItem[] {
  const byMovie = new Map(progress.map((item) => [item.slug, item]))
  return movies.map((movie) => {
    const item = (movie.slug ? byMovie.get(movie.slug) : undefined) ??
      progress.find((candidate) => candidate.id === movie.id || (candidate.tmdbId && candidate.tmdbId === movie.tmdbId))
    if (!item) return movie
    return { ...movie, progressPercentage: item.completed ? undefined : item.percentage }
  })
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
  const auth = useContext(AuthContext)
  const userId = auth?.user?.uid ?? null
  const refreshInFlightRef = useRef(false)
  const lastCatalogRefreshAtRef = useRef(0)
  const lastProgressSaveAtRef = useRef(new Map<string, number>())
  const watchlistRevisionRef = useRef(0)
  const watchlistRef = useRef<string[]>([])
  const moviesRef = useRef<MovieItem[]>([])
  const watchProgressRef = useRef<MovieWatchProgress[]>([])
  const syncedAccountRef = useRef<string | null>(null)
  const shouldMigrateWatchlistRef = useRef(false)
  const [movies, setMovies] = useState<MovieItem[]>(() => [
    ...OFFICIAL_VIETNAMESE_THEATRICAL_MOVIES,
    ...OFFICIAL_ACTION_THRILLER_MOVIES,
    ...OFFICIAL_THEATRICAL_ANIME_MOVIES,
    ...API_FETCHED_MOVIES,
    ...CINEMA_MOVIES,
  ])
  moviesRef.current = movies
  const [watchlistOwnerId, setWatchlistOwnerId] = useState<string | null>(userId)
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
    return readStoredWatchlist(getWatchlistStorageKey(userId)) ??
      readStoredWatchlist(WATCHLIST_STORAGE_KEY) ??
      []
  })
  watchlistRef.current = watchlist

  useEffect(() => {
    if (watchlistOwnerId === userId) return

    const scopedKey = getWatchlistStorageKey(userId)
    const scopedWatchlist = userId ? readStoredWatchlist(scopedKey) : null
    const guestWatchlist = readStoredWatchlist(WATCHLIST_STORAGE_KEY)
    shouldMigrateWatchlistRef.current = Boolean(userId && !scopedWatchlist && guestWatchlist)
    const nextWatchlist = scopedWatchlist ?? guestWatchlist ?? []
    watchlistRef.current = nextWatchlist
    setWatchlist(nextWatchlist)
    setWatchlistOwnerId(userId)
  }, [userId, watchlistOwnerId])

  useEffect(() => {
    if (watchlistOwnerId !== userId) return
    try {
      localStorage.setItem(getWatchlistStorageKey(userId), JSON.stringify(watchlist))
    } catch {
      // Ignore storage write errors
    }
  }, [userId, watchlist, watchlistOwnerId])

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
        applyWatchProgress(mergeUniqueMovies(prev, [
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
        ]), watchProgressRef.current)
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
    const resumeRecord = options?.isTrailer
      ? undefined
      : getCinemaResumeRecord(movie.id, userId ?? undefined) ??
        (movie.slug ? getCinemaResumeRecord(movie.slug, userId ?? undefined) : undefined)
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
  }, [userId])

  const closePlayer = useCallback(() => {
    setPlayingMovie(null)
    setIsPlayingTrailer(false)
  }, [])

  const saveWatchProgress = useCallback((
    movie: MovieItem,
    progressSeconds: number,
    durationSeconds: number,
    episodeIndex: number,
    force = false,
  ) => {
    if (!userId || !cinemaPersonalApi.hasToken() || !Number.isFinite(progressSeconds) || !Number.isFinite(durationSeconds)) return
    if (progressSeconds < 5 || durationSeconds <= 0) return

    const reference = getMovieReference(movie)
    if (!reference) return
    const key = movie.slug || movie.id
    const now = Date.now()
    const previousSave = lastProgressSaveAtRef.current.get(key) ?? 0
    if (!force && now - previousSave < 25_000) return
    lastProgressSaveAtRef.current.set(key, now)

    void cinemaPersonalApi.saveProgress(reference, progressSeconds, durationSeconds, episodeIndex)
      .then(() => {
        const percentage = Math.min(100, Math.floor((progressSeconds / durationSeconds) * 100))
        setMovies((current) => current.map((item) =>
          item.id === movie.id || (movie.slug && item.slug === movie.slug)
            ? { ...item, progressPercentage: percentage >= 95 ? undefined : percentage }
            : item,
        ))
      })
      .catch((error: unknown) => {
        if (!(error instanceof MoviePersonalApiError && (error.status === 401 || error.status === 404))) {
          lastProgressSaveAtRef.current.delete(key)
          console.warn('[CinemaProvider]: Could not sync watch progress; local resume data is still available.', error)
        }
      })
  }, [userId])

  useEffect(() => {
    if (!userId || auth?.isLoading || !cinemaPersonalApi.hasToken()) {
      if (!userId) {
        syncedAccountRef.current = null
        watchProgressRef.current = []
        setMovies((current) => current.map((movie) => ({ ...movie, progressPercentage: undefined })))
      }
      return
    }
    if (syncedAccountRef.current === userId) return

    watchProgressRef.current = []
    setMovies((current) => current.map((movie) => ({ ...movie, progressPercentage: undefined })))
    syncedAccountRef.current = userId
    const startRevision = watchlistRevisionRef.current
    const localWatchlist = [...watchlistRef.current]
    const catalogSnapshot = moviesRef.current
    const localOnlyWatchlistIds = new Set<string>()
    const migratingLocalWatchlist = shouldMigrateWatchlistRef.current
    let active = true

    const syncPersonalData = async () => {
      try {
        if (migratingLocalWatchlist) {
          await Promise.all(localWatchlist.map(async (savedId) => {
            const reference = referenceFromMovieId(savedId, catalogSnapshot)
            if (!reference) {
              localOnlyWatchlistIds.add(savedId)
              return
            }
            try {
              await cinemaPersonalApi.setWatchlisted(reference, true)
            } catch {
              localOnlyWatchlistIds.add(savedId)
            }
          }))
          shouldMigrateWatchlistRef.current = false
        }

        const [remoteWatchlist, progress] = await Promise.all([
          cinemaPersonalApi.listWatchlist(),
          cinemaPersonalApi.listProgress(),
        ])
        if (!active) return

        watchProgressRef.current = progress
        if (watchlistRevisionRef.current === startRevision) {
          const remoteIds = remoteWatchlist.map((item) => resolveWatchlistMovieId(item, catalogSnapshot))
          setWatchlist([...new Set([...remoteIds, ...localOnlyWatchlistIds])])
        }

        setMovies((current) => applyWatchProgress(current, progress))
        const oldestFirstProgress = [...progress].reverse()
        oldestFirstProgress.forEach((item) => {
          const movie = findCatalogMovie(catalogSnapshot, item)
          saveCinemaResumeRecord({
            movieId: movie?.id ?? item.slug,
            slug: item.slug,
            title: movie?.title ?? item.title,
            posterUrl: movie?.posterUrl ?? item.posterUrl,
            backdropUrl: movie?.backdropUrl ?? item.backdropUrl,
            currentTime: item.progressSeconds,
            duration: item.durationSeconds,
            ...(item.episodeIndex == null ? {} : { episodeIndex: item.episodeIndex }),
            updatedAt: Date.parse(item.lastWatchedAt) || Date.now(),
          }, userId)
        })
      } catch (error) {
        syncedAccountRef.current = null
        console.warn('[CinemaProvider]: Could not load account movie data; local data remains available.', error)
      }
    }

    void syncPersonalData()
    return () => { active = false }
  }, [auth?.isLoading, userId])

  useEffect(() => {
    if (isCurtainIntroActive) return
    const pendingMovieId = getPendingCinemaResume()
    if (!pendingMovieId) return
    const movie = movies.find((item) => item.id === pendingMovieId || item.slug === pendingMovieId)
    if (!movie) return
    clearPendingCinemaResume()
    playMovie(movie)
  }, [isCurtainIntroActive, movies, playMovie])

  const toggleWatchlist = useCallback((movieId: string) => {
    const movie = movies.find((item) => item.id === movieId || item.slug === movieId)
    const wasSaved = watchlist.includes(movieId) || Boolean(movie?.slug && watchlist.includes(movie.slug))
    const nextSaved = !wasSaved
    watchlistRevisionRef.current += 1
    setWatchlist((prev) => {
      const identifiers = new Set([movieId, ...(movie?.slug ? [movie.slug] : [])])
      return nextSaved
        ? [...new Set([...prev, movieId])]
        : prev.filter((id) => !identifiers.has(id))
    })

    if (userId && cinemaPersonalApi.hasToken() && movie) {
      const reference = getMovieReference(movie)
      if (reference) {
        void cinemaPersonalApi.setWatchlisted(reference, nextSaved).catch((error: unknown) => {
          console.warn('[CinemaProvider]: Watchlist update could not be synced; local state was kept.', error)
        })
      }
    }
  }, [movies, userId, watchlist])

  const isInWatchlist = useCallback(
    (movieId: string) => {
      if (watchlist.includes(movieId)) return true
      const movie = movies.find((item) => item.id === movieId)
      return Boolean(movie?.slug && watchlist.includes(movie.slug))
    },
    [movies, watchlist]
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
      saveWatchProgress,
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
      saveWatchProgress,
      triggerCurtainReplay,
      skipCurtainIntro,
      finishCurtainIntro,
    ]
  )

  return <CinemaContext.Provider value={contextValue}>{children}</CinemaContext.Provider>
}

export { CinemaContext }
export type { CinemaContextValue }
