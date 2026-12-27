import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PortfolioIntro } from './PortfolioIntro'

describe('PortfolioIntro', () => {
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

  it('skips the cinematic sequence and remembers it for the session', async () => {
    const onComplete = vi.fn()
    render(<PortfolioIntro onComplete={onComplete} />)

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua intro' }))

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(sessionStorage.getItem('kietfolio-portfolio-intro-seen')).toBe('true')
  })

  it('renders the portal as a decorative layer during the opening sequence', () => {
    const { container } = render(<PortfolioIntro onComplete={vi.fn()} />)
    const portal = container.querySelector('.portfolio-intro-portal')

    expect(portal).not.toBeNull()
    expect(portal?.getAttribute('aria-hidden')).toBe('true')
  })
})
