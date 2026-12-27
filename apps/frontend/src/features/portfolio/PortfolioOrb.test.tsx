import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { PortfolioOrb } from './PortfolioOrb'

describe('PortfolioOrb', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 })
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: false,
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

  afterEach(() => vi.restoreAllMocks())

  it('waits until the intro has finished before scheduling WebGL', () => {
    const timer = vi.spyOn(window, 'setTimeout')
    const { unmount } = render(<PortfolioOrb active={false} />)

    expect(timer).not.toHaveBeenCalled()
    unmount()
  })

  it('schedules exactly one deferred WebGL initialization on a capable desktop', () => {
    const timer = vi.spyOn(window, 'setTimeout')
    const { unmount } = render(<PortfolioOrb active />)

    expect(timer).toHaveBeenCalledTimes(1)
    unmount()
  })
})
