export interface CinemaResumeRecord {
  movieId: string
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

function readMovieRecords(): CinemaResumeRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(CINEMA_PROGRESS_KEY)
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

export function listCinemaResumeRecords(): CinemaResumeRecord[] {
  return readMovieRecords().sort((a, b) => b.updatedAt - a.updatedAt)
}

export function getCinemaResumeRecord(movieId: string): CinemaResumeRecord | undefined {
  return readMovieRecords().find((record) => record.movieId === movieId)
}

export function saveCinemaResumeRecord(record: CinemaResumeRecord): void {
  if (typeof window === 'undefined' || record.currentTime < 5 || record.duration <= 0) return
  try {
    const records = readMovieRecords().filter((item) => item.movieId !== record.movieId)
    const isNearEnd = record.currentTime >= record.duration - Math.min(30, record.duration * 0.05)
    if (!isNearEnd) records.unshift(record)
    window.localStorage.setItem(CINEMA_PROGRESS_KEY, JSON.stringify(records.slice(0, 12)))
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
