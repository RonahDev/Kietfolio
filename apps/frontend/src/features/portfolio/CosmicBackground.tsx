import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  radius: number
  alpha: number
  phase: number
  speed: number
}

interface ShootingStar {
  x: number
  y: number
  length: number
  velocity: number
  angle: number
  alpha: number
}

const FRAME_INTERVAL = 1000 / 24

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function CosmicBackground() {
  const backgroundRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const background = backgroundRef.current
    let context: CanvasRenderingContext2D | null = null
    try {
      context = canvas?.getContext('2d', { alpha: true }) ?? null
    } catch {
      return
    }
    if (!canvas || !background || !context) return

    let width = 0
    let height = 0
    let frameId = 0
    let lastFrame = 0
    let nextShootingStarAt = 0
    let shootingStar: ShootingStar | null = null
    let pointerFrame = 0
    let stars: Star[] = []
    const motionReduced = prefersReducedMotion()

    const resize = () => {
      const bounds = background.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25)
      canvas.width = Math.max(1, Math.round(width * pixelRatio))
      canvas.height = Math.max(1, Math.round(height * pixelRatio))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      const isMobile = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 600px)').matches
      const count = isMobile ? 72 : 148
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.05 + 0.25,
        alpha: Math.random() * 0.48 + 0.12,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.75 + 0.2,
      }))
      draw(performance.now(), false)
    }

    const draw = (time: number, animate: boolean) => {
      context.clearRect(0, 0, width, height)
      for (const star of stars) {
        const twinkle = animate ? Math.sin(time / 1300 * star.speed + star.phase) * 0.13 : 0
        context.globalAlpha = Math.max(0.08, star.alpha + twinkle)
        context.fillStyle = star.radius > 0.92 ? '#d9fff7' : '#9edce4'
        context.beginPath()
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        context.fill()
      }

      if (animate && shootingStar) {
        const headX = shootingStar.x
        const headY = shootingStar.y
        const tailX = headX - Math.cos(shootingStar.angle) * shootingStar.length
        const tailY = headY - Math.sin(shootingStar.angle) * shootingStar.length
        const trail = context.createLinearGradient(tailX, tailY, headX, headY)
        trail.addColorStop(0, 'rgba(139, 233, 213, 0)')
        trail.addColorStop(0.78, `rgba(139, 233, 213, ${shootingStar.alpha * 0.45})`)
        trail.addColorStop(1, `rgba(232, 255, 251, ${shootingStar.alpha})`)
        context.globalAlpha = 1
        context.strokeStyle = trail
        context.lineWidth = 1.2
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(headX, headY)
        context.stroke()
        shootingStar.x += Math.cos(shootingStar.angle) * shootingStar.velocity
        shootingStar.y += Math.sin(shootingStar.angle) * shootingStar.velocity
        shootingStar.alpha -= 0.012
        if (shootingStar.alpha <= 0 || headX > width + 80 || headY > height + 80) shootingStar = null
      }
      context.globalAlpha = 1
    }

    const animate = (time: number) => {
      if (document.visibilityState === 'hidden') {
        frameId = 0
        return
      }
      if (time - lastFrame >= FRAME_INTERVAL) {
        lastFrame = time
        if (time >= nextShootingStarAt && !shootingStar) {
          const startsFromTop = Math.random() > 0.42
          shootingStar = {
            x: startsFromTop ? Math.random() * width * 0.85 : -25,
            y: startsFromTop ? -20 : Math.random() * height * 0.42,
            length: 56 + Math.random() * 58,
            velocity: 8 + Math.random() * 3,
            angle: Math.PI / 4 + (Math.random() - 0.5) * 0.2,
            alpha: 0.75,
          }
          nextShootingStarAt = time + 15000 + Math.random() * 12000
        }
        draw(time, true)
      }
      frameId = window.requestAnimationFrame(animate)
    }

    const start = () => {
      if (motionReduced || document.visibilityState === 'hidden' || frameId) return
      nextShootingStarAt = performance.now() + 9000 + Math.random() * 10000
      frameId = window.requestAnimationFrame(animate)
    }
    const stop = () => {
      if (frameId) window.cancelAnimationFrame(frameId)
      frameId = 0
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') stop()
      else start()
    }
    const onPointerMove = (event: PointerEvent) => {
      const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
      if (event.pointerType === 'touch' || coarsePointer) return
      if (pointerFrame) return
      pointerFrame = window.requestAnimationFrame(() => {
        const x = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 7
        const y = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 7
        background.style.setProperty('--cosmic-pointer-x', `${x.toFixed(1)}px`)
        background.style.setProperty('--cosmic-pointer-y', `${y.toFixed(1)}px`)
        pointerFrame = 0
      })
    }

    resize()
    if (!motionReduced) start()
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      stop()
      if (pointerFrame) window.cancelAnimationFrame(pointerFrame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return (
    <div ref={backgroundRef} className="portfolio-cosmic-background" aria-hidden="true">
      <canvas ref={canvasRef} className="portfolio-star-canvas" />
      <div className="portfolio-nebula portfolio-nebula-one" />
      <div className="portfolio-nebula portfolio-nebula-two" />
      <div className="portfolio-cosmic-horizon" />
    </div>
  )
}
