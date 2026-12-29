import { afterEach, describe, expect, it, vi } from 'vitest'
import { MovieIngestionService, getProviderEpisodeNumber } from '../services/movieIngestion.service'

describe('Movie provider episode normalization', () => {
  afterEach(() => vi.restoreAllMocks())

  it('uses provider episode labels instead of each server array position', () => {
    expect(getProviderEpisodeNumber('Tập 02', 'tap-02', 0)).toBe(2)
    expect(getProviderEpisodeNumber('Tập 06-10', 'tap-06-10', 1)).toBe(1_060_010)
    expect(getProviderEpisodeNumber('01–05', 'tap-01-05', 0)).toBe(1_010_005)
    expect(getProviderEpisodeNumber('Special', 'special', 4)).toBe(5)
  })

  it('keeps grouped dubbed episodes distinct from canonical single episodes', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        movie: { content: '', category: [], actor: [] },
        episodes: [
          {
            server_name: 'Vietsub',
            server_data: [
              { name: 'Tập 01', slug: 'tap-01', link_m3u8: 'https://media.example/01.m3u8' },
              { name: 'Tập 02', slug: 'tap-02', link_m3u8: 'https://media.example/02.m3u8' },
            ],
          },
          {
            server_name: 'Thuyết Minh',
            server_data: [
              { name: 'Tập 01-05', slug: 'tap-01-05', link_m3u8: 'https://media.example/01-05-dub.m3u8' },
            ],
          },
        ],
      }),
    } as Response)

    const detail = await MovieIngestionService.fetchKKPhimDetail('test-series')
    expect(detail?.episodes?.map(({ name, episodeNumber, serverName }) => ({ name, episodeNumber, serverName }))).toEqual([
      { name: 'Tập 01', episodeNumber: 1, serverName: 'Vietsub' },
      { name: 'Tập 02', episodeNumber: 2, serverName: 'Vietsub' },
      { name: 'Tập 01-05', episodeNumber: 1_010_005, serverName: 'Thuyết Minh' },
    ])
  })
})
