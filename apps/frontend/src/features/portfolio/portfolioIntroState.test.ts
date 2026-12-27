import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PORTFOLIO_INTRO_KEY, shouldPlayPortfolioIntro } from './portfolioIntroState'

describe('portfolio intro session behavior', () => {
  beforeEach(() => {
    sessionStorage.clear()
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? false : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  })

  it('plays once in the current browser session', () => {
    expect(shouldPlayPortfolioIntro()).toBe(true)
    sessionStorage.setItem(PORTFOLIO_INTRO_KEY, 'true')
    expect(shouldPlayPortfolioIntro()).toBe(false)
  })

  it('does not play when reduced motion is requested', () => {
    vi.mocked(window.matchMedia).mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    expect(shouldPlayPortfolioIntro()).toBe(false)
  })
})
