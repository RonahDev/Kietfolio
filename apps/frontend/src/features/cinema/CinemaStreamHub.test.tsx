import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { CinemaStreamHub } from './CinemaStreamHub'
import { LanguageProvider, AuthProvider, WhaleCinematicProvider, PerformanceProvider } from '@/context'
import React from 'react'

// Mock Three.js scene to avoid WebGL context errors in JSDOM headless environment
vi.mock('./scenes/CurtainScene', () => ({
  CurtainScene: () => <div data-testid="mock-curtain-scene" />,
}))

// Mock remote cinema services to avoid unhandled network requests in test environment
vi.mock('./services/cinemaService', () => ({
  fetchTMDbTrendingMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimVietnameseMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimSingleMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimSeriesMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimAnimeMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimAnimationMovies: vi.fn().mockResolvedValue([]),
  searchKKPhimMovies: vi.fn().mockResolvedValue([]),
  fetchTheatricalMovies: vi.fn().mockResolvedValue([]),
  fetchTMDbNowPlayingVietnam: vi.fn().mockResolvedValue([]),
  fetchKKPhimStreamDetails: vi.fn().mockResolvedValue(null),
  fetchKKPhimMovieDetail: vi.fn().mockResolvedValue(null),
  fetchTMDbTrailerKey: vi.fn().mockResolvedValue(null),
  fetchBackendLiveMovies: vi.fn().mockResolvedValue([]),
  fetchKKPhimCuratedCollections: vi.fn().mockResolvedValue({
    koreanRomance: [],
    vietnameseComedy: [],
    vietnameseTet: [],
    vietnameseHistory: [],
  }),
}))

describe('CinemaStreamHub Component Suite', () => {
  // 20s suite timeout for full JSDOM DOM tree rendering
  vi.setConfig({ testTimeout: 20000 })
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.setItem('kietfolio_cinema_curtain_seen', 'true') // skip intro by default in tests
    vi.clearAllMocks()
  })

  const renderWithProviders = async (ui: React.ReactElement) => {
    let result: ReturnType<typeof render>
    await act(async () => {
      result = render(
        <LanguageProvider>
          <AuthProvider>
            <WhaleCinematicProvider>
              <PerformanceProvider>{ui}</PerformanceProvider>
            </WhaleCinematicProvider>
          </AuthProvider>
        </LanguageProvider>
      )
    })
    return result!
  }

  it('renders CinemaStreamHub with brand logo and navigation bar', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    expect(screen.getAllByText(/CINEMA/i)[0]).toBeDefined()
    expect(screen.getAllByText(/STREAM/i)[0]).toBeDefined()
    expect(screen.getAllByText(/Portfolio/i)[0]).toBeDefined()
  })

  it('reveals the CinemaStream layout only after the curtain intro completes', async () => {
    // Keep the opening-sequence assertion independent of a reduced-motion stub
    // left behind by another test file (Vitest runs with isolate disabled).
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((media: string) => ({
        matches: false,
        media,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
    sessionStorage.removeItem('kietfolio_cinema_curtain_seen')
    const { container } = await renderWithProviders(
      <CinemaStreamHub onBackToPortfolio={vi.fn()} />
    )

    const appContent = container.querySelector('.cinema-app-content')
    expect(container.querySelector('.cinema-shell')?.getAttribute('data-intro-active')).toBe('true')
    expect(appContent?.getAttribute('aria-hidden')).toBe('true')
    expect(appContent?.hasAttribute('inert')).toBe(true)
    expect(container.querySelector('.cinema-curtain-smoke')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelectorAll('.cinema-curtain-smoke__puff')).toHaveLength(3)

    await act(async () => {
      fireEvent.click(screen.getByTitle('Bỏ qua màn mở rạp (Phím ESC)'))
    })

    expect(container.querySelector('.cinema-shell')?.getAttribute('data-intro-active')).toBe('false')
    expect(container.querySelector('.cinema-curtain-smoke')).toBeNull()
    expect(appContent?.getAttribute('aria-hidden')).toBe('false')
    expect(appContent?.hasAttribute('inert')).toBe(false)
  })

  it('invokes onBackToPortfolio callback when clicking back button', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    const backBtn = screen.getByTitle('Quay lại Portfolio chính của Mai Anh Kiệt')
    await act(async () => {
      fireEvent.click(backBtn)
    })
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('displays movie category rows such as Trending and Top Rated', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    expect(screen.getByText(/Thịnh Hành & Đang Sốt/i)).toBeDefined()
    expect(screen.getByText(/Tuyệt Tác Điện Ảnh & Giải Thưởng/i)).toBeDefined()
    expect(screen.getByText(/Vũ Trụ Cyberpunk/i)).toBeDefined()
    expect(screen.getAllByText(/Kỹ Thuật Hệ Thống & Logistics/i)[0]).toBeDefined()
  })

  it('filters movies when typing into the search input', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    // Click search icon
    const searchBtn = screen.getByTitle('Tìm kiếm phim')
    await act(async () => {
      fireEvent.click(searchBtn)
    })

    const searchInput = screen.getByPlaceholderText(/Tìm phim, đạo diễn/i)
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Oppenheimer' } })
    })

    expect(screen.getByText(/Kết quả tìm kiếm cho: "Oppenheimer"/i)).toBeDefined()
    expect(screen.getAllByText(/The Quantum Horizon/i)[0]).toBeDefined()
  })

  it('switches to Watchlist view tab properly', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    const watchlistTab = screen.getByText(/Danh Sách Của Tôi/i)
    await act(async () => {
      fireEvent.click(watchlistTab)
    })

    expect(screen.getByText(/Danh Sách Phim Yêu Thích Của Tôi/i)).toBeDefined()
  })

  it('switches to Theatrical view tab properly', async () => {
    const onBack = vi.fn()
    await renderWithProviders(<CinemaStreamHub onBackToPortfolio={onBack} />)

    const theatricalTabs = screen.getAllByText(/Chiếu Rạp/i)
    await act(async () => {
      fireEvent.click(theatricalTabs[0])
    })

    expect(screen.getByText(/Tác Phẩm Điện Ảnh Chiếu Rạp Mới Nhất/i)).toBeDefined()
  })
})
