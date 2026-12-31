export interface CinemaResumeRecord {
  movieId: string
  slug?: string
  title: string
  posterUrl: string
  backdropUrl: string
  currentTime: number
  duration: number
  episodeIndex?: number
  updatedAt: number
}

const CINEMA_PROGRESS_KEY = 'kietfolio:continue-experience:cinema:v1'
const PENDING_CINEMA_KEY = 'kietfolio:continue-experience:pending-cinema:v1'
const PENDING_MUSIC_KEY = 'kietfolio:continue-experience:pending-music:v1'

function getCinemaProgressKey(accountId?: string): string {
  return accountId ? `${CINEMA_PROGRESS_KEY}:user:${accountId}` : CINEMA_PROGRESS_KEY
}

function readMovieRecords(accountId?: string): CinemaResumeRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(getCinemaProgressKey(accountId))
    if (!raw) return []
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is CinemaResumeRecord =>
      Boolean(
        item &&
        typeof item.movieId === 'string' &&
        typeof item.title === 'string' &&
        typeof item.currentTime === 'number' &&
        Number.isFinite(item.currentTime) &&
        typeof item.duration === 'number' &&
        Number.isFinite(item.duration) &&
        item.duration > 0 &&
        (item.episodeIndex === undefined || (typeof item.episodeIndex === 'number' && Number.isInteger(item.episodeIndex))),
      ),
    )
  } catch {
    return []
  }
}

export function listCinemaResumeRecords(accountId?: string): CinemaResumeRecord[] {
  return readMovieRecords(accountId).sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getCinemaResumeRecord(movieId: string, accountId?: string): CinemaResumeRecord | undefined {
  return readMovieRecords(accountId).find((record) => record.movieId === movieId || record.slug === movieId)
}

export function saveCinemaResumeRecord(record: CinemaResumeRecord, accountId?: string): void {
  if (typeof window === 'undefined' || record.currentTime < 5 || record.duration <= 0) return
  try {
    const records = readMovieRecords(accountId).filter(
      (item) => item.movieId !== record.movieId && (!record.slug || item.slug !== record.slug),
    )
    const isNearEnd = record.currentTime >= record.duration - Math.min(30, record.duration * 0.05)
    if (!isNearEnd) records.unshift(record)
    window.localStorage.setItem(getCinemaProgressKey(accountId), JSON.stringify(records.slice(0, 12)))
  } catch {
    // Playback should continue when browser storage is unavailable.
  }
}

export function requestCinemaResume(movieId: string): void {
  try {
    window.localStorage.setItem(PENDING_CINEMA_KEY, movieId)
  } catch {
    // Ignore storage restrictions; the cinema route remains available.
  }
}

export function getPendingCinemaResume(): string | null {
  try {
    return window.localStorage.getItem(PENDING_CINEMA_KEY)
  } catch {
    return null
  }
}

export function clearPendingCinemaResume(): void {
  try {
    window.localStorage.removeItem(PENDING_CINEMA_KEY)
  } catch {
    // Ignore storage restrictions.
  }
}

export function requestMusicHistory(trackId: string): void {
  try {
    window.sessionStorage.setItem(PENDING_MUSIC_KEY, trackId)
  } catch {
    // The music library still opens if session storage is unavailable.
  }
}

export function consumeMusicHistoryIntent(): string | null {
  try {
    const trackId = window.sessionStorage.getItem(PENDING_MUSIC_KEY)
    if (trackId) window.sessionStorage.removeItem(PENDING_MUSIC_KEY)
    return trackId
  } catch {
    return null
  }
}
