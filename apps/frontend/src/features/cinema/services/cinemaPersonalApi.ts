import { SITE_CONFIG } from '@/config'
import type { MovieItem } from '../types/cinema'

const readToken = () =>
  typeof localStorage === 'undefined' ? null : localStorage.getItem(SITE_CONFIG.storageKeys.jwtToken)

function endpoint(path: string): string {
  const baseUrl = (SITE_CONFIG.apiBaseUrl || '/api').replace(/\/$/, '')
  const apiRoot = baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`
  return `${apiRoot}/movies/me/${path}`
}

export interface MovieReference {
  movieId?: string
  slug?: string
  tmdbId?: number
}

export interface MovieWatchProgress {
  id: string
  slug: string
  tmdbId: number | null
  title: string
  titleOrigin: string | null
  posterUrl: string
  backdropUrl: string
  progressSeconds: number
  durationSeconds: number
  episodeIndex: number | null
  percentage: number
  completed: boolean
  lastWatchedAt: string
}

export interface MovieWatchlistItem {
  id: string
  slug: string
  tmdbId: number | null
  title: string
  titleOrigin: string | null
  posterUrl: string
  backdropUrl: string
  createdAt: string
}

export class MoviePersonalApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Movie data request failed (${status})`)
    this.name = 'MoviePersonalApiError'
    this.status = status
  }
}

export function getMovieReference(movie: MovieItem): MovieReference | null {
  if (movie.slug) return { slug: movie.slug, ...(movie.tmdbId ? { tmdbId: movie.tmdbId } : {}) }
  if (movie.tmdbId) return { tmdbId: movie.tmdbId }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(movie.id)) {
    return { movieId: movie.id }
  }
  return null
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken()
  if (!token) throw new Error('Sign in to sync your movie data.')

  const response = await fetch(endpoint(path), {
    ...init,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
  if (!response.ok) throw new MoviePersonalApiError(response.status)
  if (response.status === 204) return undefined as T
  const result = await response.json()
  if (!result.success) throw new Error(result.error || 'Movie data request failed')
  return result.data as T
}

export const cinemaPersonalApi = {
  hasToken: () => Boolean(readToken()),
  listWatchlist: () => request<MovieWatchlistItem[]>('watchlist'),
  setWatchlisted: (reference: MovieReference, saved: boolean) =>
    request<MovieWatchlistItem | undefined>('watchlist', {
      method: saved ? 'PUT' : 'DELETE',
      body: JSON.stringify(reference),
    }),
  listProgress: () => request<MovieWatchProgress[]>('progress'),
  saveProgress: (
    reference: MovieReference,
    progressSeconds: number,
    durationSeconds: number,
    episodeIndex: number,
  ) =>
    request('progress', {
      method: 'PUT',
      body: JSON.stringify({
        ...reference,
        progressSeconds: Math.max(0, Math.floor(progressSeconds)),
        durationSeconds: Math.max(1, Math.floor(durationSeconds)),
        episodeIndex,
      }),
    }),
}
