import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  radius: number
  alpha: number
  phase: number
  twinkleSpeed: number
  foreground: boolean
}

interface CosmicDust {
  x: number
  y: number
  radius: number
  alpha: number
  driftX: number
  driftY: number
  phase: number
}

interface ShootingStar {
  x: number
  y: number
  vx: number
  vy: number
  speed: number
  length: number
  width: number
  brightness: number
  maxAge: number
  age: number
  mint: boolean
}

const TARGET_FRAME_INTERVAL = 1000 / 30
const TWENTY_FPS_INTERVAL = 1000 / 20
const FIFTEEN_FPS_INTERVAL = 1000 / 15
const TWELVE_FPS_INTERVAL = 1000 / 12

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)

export function CosmicBackground() {
  const backgroundRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const staticCanvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const staticCanvas = staticCanvasRef.current
    const background = backgroundRef.current
    let context: CanvasRenderingContext2D | null = null
    let staticContext: CanvasRenderingContext2D | null = null
    try {
      context = canvas?.getContext('2d', { alpha: true }) ?? null
      staticContext = staticCanvas?.getContext('2d', { alpha: true }) ?? null
    } catch {
      return
    }
    if (!canvas || !staticCanvas || !background || !context || !staticContext) return

    let width = 0
    let height = 0
    let frameId = 0
    let lastFrame = 0
    let fpsSampleStart = 0
    let sampledFrames = 0
    let renderInterval = TARGET_FRAME_INTERVAL
    let drawTimeTotal = 0
    let pointerFrame = 0
    let stars: Star[] = []
    let dust: CosmicDust[] = []
    let shootingStars: ShootingStar[] = []
    const motionQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null
    const finePointerQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover) and (pointer: fine)')
      : null
    let motionReduced = motionQuery?.matches ?? false
    const supportsParallax = finePointerQuery?.matches ?? false
    const navigatorProfile = navigator as Navigator & {
      deviceMemory?: number
      connection?: { saveData?: boolean }
    }
    const lowPowerDevice = navigatorProfile.connection?.saveData === true
      || (navigatorProfile.deviceMemory !== undefined && navigatorProfile.deviceMemory <= 4)
      || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
    let isCompact = false

    const resetMeteor = (meteor: ShootingStar, staggered = false) => {
      const horizontal = Math.random() < 0.36
      const slope = horizontal
        ? randomBetween(-0.09, 0.09)
        : (Math.random() < 0.5 ? -1 : 1) * randomBetween(0.24, 0.68)
      const direction = Math.random() < 0.16 ? -1 : 1
      const angle = direction > 0 ? slope : Math.PI + slope
      meteor.speed = randomBetween(isCompact ? 155 : 185, isCompact ? 315 : 395)
      meteor.vx = Math.cos(angle) * meteor.speed
      meteor.vy = Math.sin(angle) * meteor.speed
      meteor.length = randomBetween(isCompact ? 42 : 54, isCompact ? 105 : 148)
      meteor.width = randomBetween(isCompact ? 1 : 1.3, isCompact ? 1.55 : 1.9)
      meteor.brightness = randomBetween(0.46, 0.78)
      meteor.maxAge = randomBetween(4.2, 8.5)
      meteor.age = staggered ? Math.random() * meteor.maxAge * 0.48 : 0
      meteor.mint = Math.random() < 0.68

      if (staggered) {
        meteor.x = Math.random() * width
        meteor.y = Math.random() * height
      } else {
        meteor.x = meteor.vx >= 0 ? -meteor.length - randomBetween(0, 100) : width + meteor.length + randomBetween(0, 100)
        meteor.y = randomBetween(height * 0.04, height * 0.96)
      }
    }

    const resize = () => {
      const bounds = background.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      isCompact = window.innerWidth <= 780 || !supportsParallax
      renderInterval = TARGET_FRAME_INTERVAL
      const devicePixelRatio = window.devicePixelRatio || 1
      const pixelRatio = Math.min(devicePixelRatio, lowPowerDevice || isCompact ? 1 : 1.1)
      const starPixelRatio = Math.min(devicePixelRatio, lowPowerDevice || isCompact ? 0.8 : 1)
      canvas.width = Math.max(1, Math.round(width * pixelRatio))
      canvas.height = Math.max(1, Math.round(height * pixelRatio))
      staticCanvas.width = Math.max(1, Math.round(width * starPixelRatio))
      staticCanvas.height = Math.max(1, Math.round(height * starPixelRatio))
      context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      staticContext?.setTransform(starPixelRatio, 0, 0, starPixelRatio, 0, 0)

      const starCount = lowPowerDevice ? (isCompact ? 52 : 96) : (isCompact ? 72 : 148)
      const dustCount = lowPowerDevice ? (isCompact ? 6 : 12) : (isCompact ? 12 : 26)
      const meteorCount = lowPowerDevice ? (isCompact ? 5 : 9) : (isCompact ? 7 : 14)
      stars = Array.from({ length: starCount }, () => {
        const foreground = Math.random() < 0.14
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          radius: foreground ? randomBetween(0.85, 1.35) : randomBetween(0.25, 0.8),
          alpha: foreground ? randomBetween(0.24, 0.55) : randomBetween(0.12, 0.42),
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: randomBetween(0.2, 1.15),
          foreground,
        }
      })
      dust = Array.from({ length: dustCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: randomBetween(0.5, 1.2),
        alpha: randomBetween(0.035, 0.12),
        driftX: randomBetween(-5, 5),
        driftY: randomBetween(-3.5, 3.5),
        phase: Math.random() * Math.PI * 2,
      }))
      shootingStars = Array.from({ length: meteorCount }, () => ({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        speed: 0,
        length: 0,
        width: 1,
        brightness: 0,
        maxAge: 1,
        age: 0,
        mint: true,
      }))
      shootingStars.forEach((meteor) => resetMeteor(meteor, true))
      drawStaticStars()
      drawMotion(performance.now(), false)
    }

    const update = (deltaSeconds: number) => {
      for (const particle of dust) {
        particle.x += particle.driftX * deltaSeconds
        particle.y += particle.driftY * deltaSeconds
        if (particle.x < -2) particle.x = width + 2
        if (particle.x > width + 2) particle.x = -2
        if (particle.y < -2) particle.y = height + 2
        if (particle.y > height + 2) particle.y = -2
      }

      for (const meteor of shootingStars) {
        meteor.x += meteor.vx * deltaSeconds
        meteor.y += meteor.vy * deltaSeconds
        meteor.age += deltaSeconds
        const outside = meteor.x < -meteor.length - 20
          || meteor.x > width + meteor.length + 20
          || meteor.y < -meteor.length - 20
          || meteor.y > height + meteor.length + 20
        if (outside || meteor.age >= meteor.maxAge) resetMeteor(meteor)
      }
    }

    const drawStaticStars = () => {
      if (!staticContext) return
      staticContext.clearRect(0, 0, width, height)
      for (const star of stars) {
        if (star.foreground) continue
        staticContext.globalAlpha = star.alpha
        staticContext.fillStyle = '#9edce4'
        staticContext.beginPath()
        staticContext.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        staticContext.fill()
      }
      staticContext.globalAlpha = 1
    }

    const drawMotion = (time: number, animate: boolean) => {
      if (!context) return
      context.clearRect(0, 0, width, height)

      for (const particle of dust) {
        const breathe = animate ? Math.sin(time / 1700 + particle.phase) * 0.025 : 0
        context.globalAlpha = Math.max(0.015, particle.alpha + breathe)
        context.fillStyle = '#81cbd3'
        context.beginPath()
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fill()
      }

      for (const star of stars) {
        if (!star.foreground) continue
        const twinkle = animate ? Math.sin(time / 1200 * star.twinkleSpeed + star.phase) * 0.12 : 0
        context.globalAlpha = Math.max(0.07, star.alpha + twinkle)
        context.fillStyle = '#d9fff7'
        context.beginPath()
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        context.fill()
      }

      if (animate) {
        for (const meteor of shootingStars) {
          const unitX = meteor.vx / meteor.speed
          const unitY = meteor.vy / meteor.speed
          const tailX = meteor.x - unitX * meteor.length
          const tailY = meteor.y - unitY * meteor.length
          const fadeIn = Math.min(1, meteor.age / 0.28)
          const fadeOut = Math.min(1, (meteor.maxAge - meteor.age) / 0.5)
          const intensity = meteor.brightness * fadeIn * fadeOut
          const rgb = meteor.mint ? '139, 233, 213' : '139, 206, 240'
          const trail = context.createLinearGradient(tailX, tailY, meteor.x, meteor.y)
          trail.addColorStop(0, `rgba(${rgb}, 0)`)
          trail.addColorStop(0.42, `rgba(${rgb}, ${intensity * 0.18})`)
          trail.addColorStop(0.78, `rgba(${rgb}, ${intensity * 0.55})`)
          trail.addColorStop(1, `rgba(232, 255, 251, ${intensity})`)
          context.globalAlpha = 1
          context.strokeStyle = trail
          context.lineWidth = meteor.width * 2.8
          context.lineCap = 'round'
          context.beginPath()
          context.moveTo(tailX, tailY)
          context.lineTo(meteor.x, meteor.y)
          context.stroke()
          context.lineWidth = Math.max(0.8, meteor.width * 0.72)
          context.strokeStyle = `rgba(238, 255, 253, ${intensity * 0.78})`
          context.beginPath()
          context.moveTo(meteor.x - unitX * meteor.length * 0.3, meteor.y - unitY * meteor.length * 0.3)
          context.lineTo(meteor.x, meteor.y)
          context.stroke()
          context.fillStyle = `rgba(${rgb}, ${intensity * 0.24})`
          context.beginPath()
          context.arc(meteor.x, meteor.y, meteor.width * 2.5, 0, Math.PI * 2)
          context.fill()
          context.fillStyle = `rgba(247, 255, 254, ${Math.min(1, intensity * 1.2)})`
          context.beginPath()
          context.arc(meteor.x, meteor.y, Math.max(1.2, meteor.width * 0.92), 0, Math.PI * 2)
          context.fill()
        }
      }
      context.globalAlpha = 1
    }

    const animate = (time: number) => {
      if (document.visibilityState === 'hidden' || motionReduced) {
        frameId = 0
        return
      }
      if (!lastFrame) {
        lastFrame = time
        fpsSampleStart = time
      }
      if (time - lastFrame >= renderInterval) {
        const deltaSeconds = Math.min((time - lastFrame) / 1000, 0.12)
        lastFrame = time
        update(deltaSeconds)
        const drawStartedAt = performance.now()
        drawMotion(time, true)
        drawTimeTotal += performance.now() - drawStartedAt
        sampledFrames += 1

        if (time - fpsSampleStart >= 2200) {
          const measuredFps = sampledFrames * 1000 / (time - fpsSampleStart)
          const averageDrawTime = sampledFrames ? drawTimeTotal / sampledFrames : 0
          const slowDraw = averageDrawTime > renderInterval * 0.7
          renderInterval = measuredFps < 13 ? TWELVE_FPS_INTERVAL
            : measuredFps < 17 ? FIFTEEN_FPS_INTERVAL
              : measuredFps < 27 || slowDraw ? TWENTY_FPS_INTERVAL
                : TARGET_FRAME_INTERVAL
          fpsSampleStart = time
          sampledFrames = 0
          drawTimeTotal = 0
        }
      }
      frameId = window.requestAnimationFrame(animate)
    }

    const start = () => {
      if (motionReduced || document.visibilityState === 'hidden' || frameId) return
      lastFrame = 0
      fpsSampleStart = 0
      sampledFrames = 0
      drawTimeTotal = 0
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
    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      motionReduced = event.matches
      if (motionReduced) {
        stop()
        drawMotion(performance.now(), false)
      } else {
        start()
      }
    }
    const onPointerMove = (event: PointerEvent) => {
      if (motionReduced || event.pointerType === 'touch' || !supportsParallax || pointerFrame) return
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
    if (supportsParallax) window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    motionQuery?.addEventListener('change', onMotionPreferenceChange)
    return () => {
      stop()
      if (pointerFrame) window.cancelAnimationFrame(pointerFrame)
      window.removeEventListener('resize', resize)
      if (supportsParallax) window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      motionQuery?.removeEventListener('change', onMotionPreferenceChange)
    }
  }, [])

  return (
    <div ref={backgroundRef} className="portfolio-cosmic-background" aria-hidden="true">
      <canvas ref={canvasRef} className="portfolio-star-canvas" />
      <canvas ref={staticCanvasRef} className="portfolio-static-star-canvas" />
      <div className="portfolio-nebula portfolio-nebula-one" />
      <div className="portfolio-nebula portfolio-nebula-two" />
      <div className="portfolio-cosmic-horizon" />
    </div>
  )
}
