import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { PORTFOLIO_INTRO_KEY } from './portfolioIntroState'

interface PortfolioIntroProps {
  onComplete: () => void
}

export function PortfolioIntro({ onComplete }: PortfolioIntroProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const completeRef = useRef(onComplete)
  const finishedRef = useRef(false)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)

  useEffect(() => {
    completeRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const finish = () => {
      if (finishedRef.current) return
      finishedRef.current = true
      try {
        window.sessionStorage.setItem(PORTFOLIO_INTRO_KEY, 'true')
      } catch {
        // The intro still completes when storage is unavailable.
      }
      completeRef.current()
    }

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: finish })
      timelineRef.current = timeline
      timeline
        .fromTo('.portfolio-intro-stars', { opacity: 0 }, { opacity: 0.86, duration: 0.35, ease: 'power1.out' })
        .fromTo('.portfolio-intro-beam', { xPercent: -120, opacity: 0 }, { xPercent: 120, opacity: 0.8, duration: 0.72, ease: 'power2.inOut' }, 0.2)
        .fromTo('.portfolio-intro-mark', { opacity: 0, scale: 0.78, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.65, ease: 'power3.out' }, 0.52)
        .fromTo('.portfolio-intro-name span', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.36, stagger: 0.08, ease: 'power2.out' }, 0.98)
        .fromTo('.portfolio-intro-role', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.36, ease: 'power2.out' }, 1.45)
        .to(root, { opacity: 0, duration: 0.35, ease: 'power2.inOut' }, 2.05)
    }, root)

    return () => {
      timelineRef.current?.kill()
      context.revert()
    }
  }, [])

  const skipIntro = () => {
    if (finishedRef.current) return
    finishedRef.current = true
    timelineRef.current?.kill()
    if (!rootRef.current) return
    gsap.to(rootRef.current, { opacity: 0, duration: 0.18, onComplete: () => {
      try {
        window.sessionStorage.setItem(PORTFOLIO_INTRO_KEY, 'true')
      } catch {
        // Skip remains available without browser storage.
      }
      completeRef.current()
    } })
  }

  return (
    <div ref={rootRef} className="portfolio-intro" role="region" aria-label="Màn hình giới thiệu Kiệtfolio">
      <div className="portfolio-intro-stars" />
      <div className="portfolio-intro-beam" />
      <button className="portfolio-intro-skip" type="button" onClick={skipIntro}>Bỏ qua intro</button>
      <div className="portfolio-intro-center">
        <span className="portfolio-intro-mark" aria-hidden="true">K</span>
        <h2 className="portfolio-intro-name" aria-label="Mai Anh Kiệt"><span>MAI</span><span>ANH</span><span>KIỆT</span></h2>
        <p className="portfolio-intro-role">SOFTWARE ENGINEERING STUDENT <i /> FPT UNIVERSITY</p>
      </div>
      <span className="portfolio-intro-coordinate" aria-hidden="true">10°52′ N&nbsp; · &nbsp;106°48′ E</span>
    </div>
  )
}
