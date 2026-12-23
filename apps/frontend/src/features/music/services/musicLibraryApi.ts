import type { MusicPlaylist, MusicTrack } from '../types/music'

const tokenKey = 'kietfolio_auth_jwt_token'
const token = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(tokenKey))

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const auth = token()
  if (!auth) throw new Error('Sign in to sync your music library.')
  const response = await fetch(`/api/music${path}`, {
    method,
    headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!response.ok) throw new Error(`Music API request failed (${response.status})`)
  if (response.status === 204) return undefined as T
  const json = await response.json()
  return json.data as T
}

interface ApiPlaylist {
  id: string
  name: string
  description: string | null
  createdAt: string
  updatedAt: string
  tracks: Array<{ position: number; track: { providerTrackId: string } }>
}

function mapPlaylist(item: ApiPlaylist): MusicPlaylist {
  return {
    id: item.id,
    name: item.name,
    description: item.description ?? '',
    coverUrl: '',
    trackIds: [...(item.tracks ?? [])].sort((a, b) => a.position - b.position).map((entry) => entry.track.providerTrackId),
    createdAt: new Date(item.createdAt).getTime(),
    updatedAt: new Date(item.updatedAt).getTime(),
  }
}

export const musicLibraryApi = {
  async list(): Promise<MusicPlaylist[]> {
    const data = await request<ApiPlaylist[]>('/playlists')
    return data.map(mapPlaylist)
  },
  async create(input: { name: string; description: string }): Promise<MusicPlaylist> {
    return mapPlaylist(await request<ApiPlaylist>('/playlists', 'POST', input))
  },
  async update(id: string, input: { name?: string; description?: string }): Promise<void> {
    await request(`/playlists/${encodeURIComponent(id)}`, 'PATCH', input)
  },
  async remove(id: string): Promise<void> {
    await request(`/playlists/${encodeURIComponent(id)}`, 'DELETE')
  },
  async addTrack(playlistId: string, track: MusicTrack): Promise<void> {
    await request(`/playlists/${encodeURIComponent(playlistId)}/tracks`, 'POST', {
      provider: track.sourceType === 'local' ? 'local' : 'itunes',
      providerTrackId: track.id,
      title: track.title,
      artistName: track.artist,
      albumName: track.album,
      artworkUrl: /^https:\/\//i.test(track.artworkUrl) ? track.artworkUrl : null,
      durationMs: Math.max(1, Math.round(track.duration * 1000)),
    })
  },
  async removeTrack(playlistId: string, trackId: string): Promise<void> {
    await request(`/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(trackId)}`, 'DELETE')
  },
  async reorder(playlistId: string, trackIds: string[]): Promise<void> {
    await request(`/playlists/${encodeURIComponent(playlistId)}/tracks/order`, 'PUT', { trackIds })
  },
}
