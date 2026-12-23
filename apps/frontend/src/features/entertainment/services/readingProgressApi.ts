const tokenKey = 'kietfolio_auth_jwt_token'
const readToken = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(tokenKey))

export interface ReadingProgressDto {
  provider: 'catalog' | 'anilist'
  storyKey: string
  position: number
  updatedAt: string
}

export const readingProgressApi = {
  async list(): Promise<ReadingProgressDto[]> {
    const token = readToken()
    if (!token) return []
    const response = await fetch('/api/reading/progress', { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) throw new Error(`Reading progress request failed (${response.status})`)
    const json = await response.json()
    return json.data as ReadingProgressDto[]
  },
  async save(provider: ReadingProgressDto['provider'], storyKey: string, position: number): Promise<void> {
    const token = readToken()
    if (!token) return
    const response = await fetch(`/api/reading/external/${provider}/${encodeURIComponent(storyKey)}/progress`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ position }),
    })
    if (!response.ok) throw new Error(`Reading progress save failed (${response.status})`)
  },
}
