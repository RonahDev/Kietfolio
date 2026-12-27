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
        .fromTo('.portfolio-intro-stars', { opacity: 0 }, { opacity: 0.86, duration: 0.58, ease: 'power1.out' })
        .fromTo('.portfolio-intro-ambient', { opacity: 0 }, { opacity: 0.68, duration: 1.15, ease: 'power2.out' }, 0.08)
        .fromTo('.portfolio-intro-beam', { xPercent: -120, opacity: 0 }, { xPercent: 120, opacity: 0.8, duration: 0.82, ease: 'power2.inOut' }, 0.28)
        .fromTo('.portfolio-intro-portal', { xPercent: -50, yPercent: -50, scale: 0.06, opacity: 0, rotation: -18 }, { xPercent: -50, yPercent: -50, scale: 1, opacity: 0.92, rotation: 0, duration: 1.28, ease: 'power3.out' }, 0.62)
        .fromTo('.portfolio-intro-mark', { opacity: 0, scale: 0.68, y: 16 }, { opacity: 1, scale: 1, y: 0, duration: 0.62, ease: 'back.out(1.35)' }, 1.5)
        .fromTo('.portfolio-intro-name span', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.36, stagger: 0.08, ease: 'power2.out' }, 1.93)
        .fromTo('.portfolio-intro-role', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.36, ease: 'power2.out' }, 2.42)
        .to('.portfolio-intro-portal', { scale: 5.4, opacity: 0, duration: 0.74, ease: 'power3.in' }, 2.88)
        .to('.portfolio-intro-center', { scale: 1.16, opacity: 0, duration: 0.64, ease: 'power3.in' }, 2.98)
        .to(root, { opacity: 0, duration: 0.42, ease: 'power2.inOut' }, 3.3)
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
      <div className="portfolio-intro-ambient" />
      <div className="portfolio-intro-beam" />
      <div className="portfolio-intro-portal" aria-hidden="true"><span className="portfolio-intro-portal-core" /></div>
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
