import { isReducedMotion } from '@/animations'

export const PORTFOLIO_INTRO_KEY = 'kietfolio-portfolio-intro-seen'

export function shouldPlayPortfolioIntro() {
  if (typeof window === 'undefined' || isReducedMotion()) return false
  try {
    return window.sessionStorage.getItem(PORTFOLIO_INTRO_KEY) !== 'true'
  } catch {
    return false
  }
}
