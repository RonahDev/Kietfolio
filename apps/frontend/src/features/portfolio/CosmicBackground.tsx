import { useEffect, useRef } from 'react'

type MeteorKind = 'grand' | 'medium' | 'small'
type MeteorPalette = 'ice' | 'solar' | 'violet'

const grandPalettes: Record<MeteorPalette, { tail: string; middle: string; glow: string; head: string; sparkle: string }> = {
  ice: { tail: '54, 130, 255', middle: '73, 213, 255', glow: '139, 233, 213', head: '244, 255, 255', sparkle: '#b5ebff' },
  solar: { tail: '117, 82, 255', middle: '245, 112, 206', glow: '255, 160, 86', head: '255, 245, 203', sparkle: '#ffd39b' },
  violet: { tail: '69, 116, 255', middle: '177, 107, 255', glow: '255, 143, 204', head: '255, 245, 236', sparkle: '#efc8ff' },
}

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
  kind: MeteorKind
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
  delay: number
  emissionClock: number
  emissionInterval: number
  burstAt: number
  palette: MeteorPalette
  companion: boolean
  mint: boolean
}

interface SparkParticle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alpha: number
  age: number
  life: number
  active: boolean
  color: string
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
    let sparkCursor = 0
    let stars: Star[] = []
    let dust: CosmicDust[] = []
    let meteors: ShootingStar[] = []
    let sparks: SparkParticle[] = []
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

    const spawnAtEdge = (meteor: ShootingStar) => {
      const { kind } = meteor
      const leftToRight = Math.random() > 0.43
      const direction = leftToRight ? 1 : -1
      const horizontal = kind === 'grand' ? Math.random() < 0.38 : Math.random() < 0.2
      const shallowSlope = kind === 'grand' ? randomBetween(-0.1, 0.1) : randomBetween(-0.72, 0.72)
      let angle = direction > 0 ? shallowSlope : Math.PI + shallowSlope
      const fromVerticalEdge = kind !== 'grand' && !horizontal && Math.random() < 0.28

      if (fromVerticalEdge) {
        const fromTop = Math.random() > 0.5
        const slope = randomBetween(0.28, 1.02)
        const travelRight = Math.random() > 0.5
        angle = fromTop
          ? (travelRight ? slope : Math.PI - slope)
          : (travelRight ? Math.PI * 2 - slope : Math.PI + slope)
        meteor.x = randomBetween(width * 0.05, width * 0.95)
        meteor.y = fromTop ? -meteor.length : height + meteor.length
      } else {
        meteor.x = leftToRight ? -meteor.length - randomBetween(0, 80) : width + meteor.length + randomBetween(0, 80)
        if (kind === 'grand') {
          const topBand = Math.random() > 0.48
          meteor.y = topBand ? randomBetween(height * 0.06, height * 0.18) : randomBetween(height * 0.82, height * 0.94)
        } else {
          const region = Math.floor(Math.random() * 5)
          const bands = [
            [0.08, 0.28],
            [0.25, 0.45],
            [0.42, 0.62],
            [0.58, 0.78],
            [0.72, 0.93],
          ] as const
          const [min, max] = bands[region]
          meteor.y = randomBetween(height * min, height * max)
        }
      }

      meteor.vx = Math.cos(angle) * meteor.speed
      meteor.vy = Math.sin(angle) * meteor.speed
    }

    const resetMeteor = (meteor: ShootingStar, staggered = false, initialDelay = 0) => {
      if (meteor.kind === 'grand') {
        meteor.speed = randomBetween(isCompact ? 190 : 215, isCompact ? 285 : 340)
        meteor.length = randomBetween(isCompact ? 150 : 220, isCompact ? 260 : 390)
        meteor.width = randomBetween(isCompact ? 1.7 : 2.2, isCompact ? 2.7 : 3.5)
        meteor.brightness = randomBetween(0.76, 0.98)
        meteor.maxAge = randomBetween(8.5, 13.5)
        meteor.emissionInterval = randomBetween(0.075, 0.14)
        meteor.burstAt = isCompact ? randomBetween(0.7, 1.8) : randomBetween(3.2, 6.6)
        meteor.delay = staggered ? initialDelay : randomBetween(4.2, 8.2)
      } else if (meteor.kind === 'medium') {
        meteor.speed = randomBetween(isCompact ? 240 : 270, isCompact ? 410 : 480)
        meteor.length = randomBetween(isCompact ? 68 : 85, isCompact ? 142 : 190)
        meteor.width = randomBetween(1.05, 1.65)
        meteor.brightness = randomBetween(0.38, 0.65)
        meteor.maxAge = randomBetween(4.5, 7.5)
        meteor.emissionInterval = randomBetween(0.2, 0.34)
        meteor.burstAt = Number.POSITIVE_INFINITY
        meteor.delay = staggered ? initialDelay : randomBetween(0.3, 1.05)
      } else {
        meteor.speed = randomBetween(isCompact ? 350 : 390, isCompact ? 580 : 680)
        meteor.length = randomBetween(isCompact ? 24 : 30, isCompact ? 62 : 78)
        meteor.width = randomBetween(0.65, 1.05)
        meteor.brightness = randomBetween(0.16, 0.34)
        meteor.maxAge = randomBetween(2.8, 4.8)
        meteor.emissionInterval = randomBetween(0.3, 0.5)
        meteor.burstAt = Number.POSITIVE_INFINITY
        meteor.delay = staggered ? initialDelay : randomBetween(0.08, 0.42)
      }

      meteor.age = staggered ? Math.random() * meteor.maxAge * 0.3 : 0
      meteor.emissionClock = Math.random() * meteor.emissionInterval
      meteor.palette = meteor.kind === 'grand'
        ? (Math.random() < 0.56 ? 'solar' : Math.random() < 0.68 ? 'ice' : 'violet')
        : 'ice'
      meteor.companion = false
      meteor.mint = Math.random() < (meteor.kind === 'small' ? 0.55 : 0.74)
      if (staggered) {
        meteor.x = randomBetween(width * 0.08, width * 0.92)
        meteor.y = meteor.kind === 'grand'
          ? (Math.random() > 0.5 ? randomBetween(height * 0.09, height * 0.2) : randomBetween(height * 0.8, height * 0.91))
          : randomBetween(height * 0.08, height * 0.92)
        const angle = meteor.kind === 'grand'
          ? (Math.random() > 0.5 ? randomBetween(-0.1, 0.1) : Math.PI + randomBetween(-0.1, 0.1))
          : randomBetween(0, Math.PI * 2)
        meteor.vx = Math.cos(angle) * meteor.speed
        meteor.vy = Math.sin(angle) * meteor.speed
      } else {
        spawnAtEdge(meteor)
      }
    }

    const emitSpark = (meteor: ShootingStar, cluster = false) => {
      const unitX = meteor.vx / meteor.speed
      const unitY = meteor.vy / meteor.speed
      const trailPosition = randomBetween(8, meteor.length * 0.58)
      const spark = sparks[sparkCursor]
      sparkCursor = (sparkCursor + 1) % sparks.length
      spark.x = meteor.x - unitX * trailPosition + randomBetween(-4, 4)
      spark.y = meteor.y - unitY * trailPosition + randomBetween(-4, 4)
      spark.vx = -unitX * randomBetween(12, 55) + randomBetween(-36, 36)
      spark.vy = -unitY * randomBetween(12, 55) + randomBetween(-36, 36)
      spark.radius = randomBetween(0.55, cluster ? 1.45 : 1.1)
      spark.alpha = randomBetween(0.38, 0.84)
      spark.age = 0
      spark.life = randomBetween(0.38, cluster ? 0.82 : 0.68)
      spark.active = true
      spark.color = meteor.kind === 'grand' || meteor.companion
        ? grandPalettes[meteor.palette].sparkle
        : meteor.mint ? '#a2f5e6' : '#a8ddff'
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

      const isHighPerformance = !isCompact && !lowPowerDevice
        && (navigator.hardwareConcurrency >= 8 || (navigatorProfile.deviceMemory ?? 0) >= 8)
      const starCount = isCompact ? (lowPowerDevice ? 40 : 56) : (lowPowerDevice ? 100 : isHighPerformance ? 134 : 124)
      const dustCount = isCompact ? (lowPowerDevice ? 8 : 12) : (lowPowerDevice ? 16 : isHighPerformance ? 22 : 20)
      const grandCount = isCompact ? 1 : isHighPerformance ? 3 : 2
      const mediumCount = isCompact ? (lowPowerDevice ? 3 : 4) : isHighPerformance ? 8 : lowPowerDevice ? 4 : 6
      const smallCount = isCompact ? (lowPowerDevice ? 5 : 7) : isHighPerformance ? 16 : lowPowerDevice ? 8 : 12
      stars = Array.from({ length: starCount }, () => {
        const foreground = Math.random() < 0.13
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          radius: foreground ? randomBetween(0.9, 1.4) : randomBetween(0.25, 0.8),
          alpha: foreground ? randomBetween(0.28, 0.55) : randomBetween(0.14, 0.42),
          phase: Math.random() * Math.PI * 2,
          twinkleSpeed: randomBetween(0.2, 1.15),
          foreground,
        }
      })
      dust = Array.from({ length: dustCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: randomBetween(0.5, 1.25),
        alpha: randomBetween(0.035, 0.11),
        driftX: randomBetween(-4, 4),
        driftY: randomBetween(-3, 3),
        phase: Math.random() * Math.PI * 2,
      }))
      meteors = []
      for (let index = 0; index < grandCount; index += 1) {
        const meteor: ShootingStar = {
          kind: 'grand', x: 0, y: 0, vx: 0, vy: 0, speed: 0, length: 0, width: 0,
          brightness: 0, maxAge: 1, age: 0, delay: 0, emissionClock: 0,
          emissionInterval: 0.1, burstAt: 0, palette: 'ice', companion: false, mint: true,
        }
        resetMeteor(meteor, true, index === 0 ? 0 : randomBetween(2.4, 5.2))
        meteors.push(meteor)
      }
      const mediumDelays = Array.from({ length: mediumCount }, () => randomBetween(0, 1.5))
      const smallDelays = Array.from({ length: smallCount }, () => randomBetween(0, 0.8))
      for (let index = 0; index < mediumCount; index += 1) {
        const meteor: ShootingStar = {
          kind: 'medium', x: 0, y: 0, vx: 0, vy: 0, speed: 0, length: 0, width: 0,
          brightness: 0, maxAge: 1, age: 0, delay: 0, emissionClock: 0,
          emissionInterval: 0.25, burstAt: Number.POSITIVE_INFINITY, palette: 'ice', companion: false, mint: true,
        }
        resetMeteor(meteor, true, mediumDelays[index])
        meteors.push(meteor)
      }
      for (let index = 0; index < smallCount; index += 1) {
        const meteor: ShootingStar = {
          kind: 'small', x: 0, y: 0, vx: 0, vy: 0, speed: 0, length: 0, width: 0,
          brightness: 0, maxAge: 1, age: 0, delay: 0, emissionClock: 0,
          emissionInterval: 0.4, burstAt: Number.POSITIVE_INFINITY, palette: 'ice', companion: false, mint: true,
        }
        resetMeteor(meteor, true, smallDelays[index])
        meteors.push(meteor)
      }
      sparks = Array.from({ length: isCompact ? 44 : lowPowerDevice ? 64 : 104 }, () => ({
        x: 0, y: 0, vx: 0, vy: 0, radius: 0, alpha: 0, age: 0, life: 1, active: false, color: '#a2f5e6',
      }))
      sparkCursor = 0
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

      for (const spark of sparks) {
        if (!spark.active) continue
        spark.x += spark.vx * deltaSeconds
        spark.y += spark.vy * deltaSeconds
        spark.vx *= 0.985
        spark.vy *= 0.985
        spark.age += deltaSeconds
        if (spark.age >= spark.life) spark.active = false
      }

      for (const meteor of meteors) {
        if (meteor.delay > 0) {
          meteor.delay = Math.max(0, meteor.delay - deltaSeconds)
          continue
        }
        meteor.x += meteor.vx * deltaSeconds
        meteor.y += meteor.vy * deltaSeconds
        meteor.age += deltaSeconds
        if (meteor.kind === 'grand') {
          meteor.emissionClock += deltaSeconds
          while (meteor.emissionClock >= meteor.emissionInterval) {
            meteor.emissionClock -= meteor.emissionInterval
            emitSpark(meteor)
            if (Math.random() < 0.11) {
              emitSpark(meteor, true)
              emitSpark(meteor, true)
            }
          }
          if (meteor.age >= meteor.burstAt) {
            const companions = meteors.filter((item) => item.kind === 'small')
            const companionCount = Math.min(companions.length, Math.random() < 0.32 ? 3 : 2)
            for (let index = 0; index < companionCount; index += 1) {
              const companion = companions.splice(Math.floor(Math.random() * companions.length), 1)[0]
              if (!companion) break
              const angle = Math.atan2(meteor.vy, meteor.vx) + randomBetween(-0.44, 0.44)
              const speed = randomBetween(isCompact ? 360 : 420, isCompact ? 560 : 660)
              companion.x = meteor.x - meteor.vx / meteor.speed * randomBetween(8, meteor.length * 0.18)
              companion.y = meteor.y - meteor.vy / meteor.speed * randomBetween(8, meteor.length * 0.18)
              companion.speed = speed
              companion.vx = Math.cos(angle) * speed
              companion.vy = Math.sin(angle) * speed
              companion.length = randomBetween(isCompact ? 25 : 32, isCompact ? 52 : 68)
              companion.width = randomBetween(0.72, 1.08)
              companion.brightness = randomBetween(0.38, 0.58)
              companion.maxAge = randomBetween(0.75, 1.25)
              companion.age = 0
              companion.delay = 0
              companion.palette = index === 0
                ? (meteor.palette === 'solar' ? 'ice' : 'solar')
                : meteor.palette
              companion.companion = true
              companion.mint = meteor.mint
            }
            meteor.burstAt = Number.POSITIVE_INFINITY
          }
        }
        const outside = meteor.x < -meteor.length - 60
          || meteor.x > width + meteor.length + 60
          || meteor.y < -meteor.length - 60
          || meteor.y > height + meteor.length + 60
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

    const drawMeteor = (meteor: ShootingStar) => {
      if (!context || meteor.delay > 0) return
      const unitX = meteor.vx / meteor.speed
      const unitY = meteor.vy / meteor.speed
      const tailX = meteor.x - unitX * meteor.length
      const tailY = meteor.y - unitY * meteor.length
      const fadeIn = Math.min(1, meteor.age / (meteor.kind === 'grand' ? 0.38 : 0.22))
      const fadeOut = Math.min(1, (meteor.maxAge - meteor.age) / (meteor.kind === 'grand' ? 0.8 : 0.45))
      const intensity = meteor.brightness * fadeIn * fadeOut
      const isGrandStyle = meteor.kind === 'grand' || meteor.companion
      const palette = grandPalettes[meteor.palette]
      const rgb = isGrandStyle ? palette.tail : meteor.mint ? '139, 233, 213' : '139, 206, 240'
      const middleRgb = isGrandStyle ? palette.middle : rgb
      const glowRgb = isGrandStyle ? palette.glow : rgb
      const headRgb = isGrandStyle ? palette.head : '245, 255, 254'
      const trail = context.createLinearGradient(tailX, tailY, meteor.x, meteor.y)
      trail.addColorStop(0, `rgba(${rgb}, 0)`)
      trail.addColorStop(0.4, `rgba(${rgb}, ${intensity * (meteor.kind === 'small' ? 0.16 : 0.28)})`)
      trail.addColorStop(0.7, `rgba(${middleRgb}, ${intensity * (meteor.kind === 'small' ? 0.42 : 0.68)})`)
      trail.addColorStop(0.9, `rgba(${glowRgb}, ${intensity * 0.86})`)
      trail.addColorStop(1, `rgba(${headRgb}, ${intensity})`)
      context.globalAlpha = 1
      context.lineCap = 'round'
      context.strokeStyle = trail
      context.beginPath()
      context.moveTo(tailX, tailY)
      context.lineTo(meteor.x, meteor.y)

      if (isGrandStyle) {
        const outerEndX = meteor.x - unitX * meteor.width * 13
        const outerEndY = meteor.y - unitY * meteor.width * 13
        const middleEndX = meteor.x - unitX * meteor.width * 8
        const middleEndY = meteor.y - unitY * meteor.width * 8
        const coreEndX = meteor.x - unitX * meteor.width * 4
        const coreEndY = meteor.y - unitY * meteor.width * 4

        context.lineWidth = meteor.width * 8
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(outerEndX, outerEndY)
        context.stroke()
        context.lineWidth = meteor.width * 3.2
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(middleEndX, middleEndY)
        context.stroke()
        context.lineWidth = meteor.width
        context.strokeStyle = `rgba(${headRgb}, ${intensity * 0.94})`
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(coreEndX, coreEndY)
        context.stroke()

        // Draw the head as a forward-pointing plasma shape. A circular radial bloom
        // made the comet look like a glowing ball instead of the long flare in the
        // supplied visual reference.
        context.save()
        context.translate(meteor.x, meteor.y)
        context.rotate(Math.atan2(unitY, unitX))

        context.strokeStyle = `rgba(${glowRgb}, ${intensity * 0.22})`
        context.lineWidth = meteor.width * 7
        context.beginPath()
        context.moveTo(-meteor.width * 12, 0)
        context.lineTo(meteor.width * 8, 0)
        context.stroke()

        const flare = context.createLinearGradient(-meteor.width * 13, 0, meteor.width * 10, 0)
        flare.addColorStop(0, `rgba(${rgb}, 0)`)
        flare.addColorStop(0.35, `rgba(${middleRgb}, ${intensity * 0.44})`)
        flare.addColorStop(0.7, `rgba(${glowRgb}, ${intensity * 0.88})`)
        flare.addColorStop(0.92, `rgba(${headRgb}, ${intensity})`)
        flare.addColorStop(1, `rgba(255, 255, 255, ${intensity * 0.72})`)
        context.fillStyle = flare
        context.beginPath()
        context.moveTo(-meteor.width * 13, 0)
        context.quadraticCurveTo(-meteor.width * 5, -meteor.width * 3.2, meteor.width * 1.2, -meteor.width * 2.4)
        context.quadraticCurveTo(meteor.width * 7, -meteor.width * 1.2, meteor.width * 10, 0)
        context.quadraticCurveTo(meteor.width * 7, meteor.width * 1.2, meteor.width * 1.2, meteor.width * 2.4)
        context.quadraticCurveTo(-meteor.width * 5, meteor.width * 3.2, -meteor.width * 13, 0)
        context.closePath()
        context.fill()

        const core = context.createLinearGradient(-meteor.width * 8, 0, meteor.width * 8, 0)
        core.addColorStop(0, `rgba(${middleRgb}, 0)`)
        core.addColorStop(0.48, `rgba(${glowRgb}, ${intensity * 0.82})`)
        core.addColorStop(0.82, `rgba(${headRgb}, ${intensity})`)
        core.addColorStop(1, `rgba(255, 255, 255, ${intensity * 0.92})`)
        context.fillStyle = core
        context.beginPath()
        context.moveTo(-meteor.width * 8, 0)
        context.quadraticCurveTo(-meteor.width * 3, -meteor.width * 1.6, meteor.width * 1.5, -meteor.width * 1.05)
        context.lineTo(meteor.width * 8, 0)
        context.lineTo(meteor.width * 1.5, meteor.width * 1.05)
        context.quadraticCurveTo(-meteor.width * 3, meteor.width * 1.6, -meteor.width * 8, 0)
        context.closePath()
        context.fill()

        // Uneven rays give the head a sharp, energetic flare instead of a round star.
        context.lineCap = 'round'
        const rays = [
          { x: 1, y: 0, length: 13, alpha: 0.9 },
          { x: -1, y: 0, length: 7, alpha: 0.65 },
          { x: 0, y: -1, length: 5.4, alpha: 0.82 },
          { x: 0, y: 1, length: 4.1, alpha: 0.62 },
          { x: 0.72, y: -0.7, length: 4.7, alpha: 0.7 },
          { x: -0.64, y: 0.76, length: 3.3, alpha: 0.52 },
        ]
        for (const ray of rays) {
          context.strokeStyle = `rgba(${headRgb}, ${intensity * ray.alpha})`
          context.lineWidth = Math.max(0.7, meteor.width * (ray.length > 8 ? 0.45 : 0.28))
          context.beginPath()
          context.moveTo(-ray.x * meteor.width * 1.2, -ray.y * meteor.width * 1.2)
          context.lineTo(ray.x * meteor.width * ray.length, ray.y * meteor.width * ray.length)
          context.stroke()
        }
        context.restore()

        for (const fragment of [0.28, 0.44]) {
          const fragmentX = meteor.x - unitX * meteor.length * fragment
          const fragmentY = meteor.y - unitY * meteor.length * fragment
          context.strokeStyle = `rgba(${headRgb}, ${intensity * (0.48 - fragment * 0.5)})`
          context.lineWidth = Math.max(0.65, meteor.width * 0.55)
          context.beginPath()
          context.moveTo(fragmentX - unitX * 12, fragmentY - unitY * 12)
          context.lineTo(fragmentX + unitX * 8, fragmentY + unitY * 8)
          context.stroke()
        }
      } else {
        context.lineWidth = meteor.kind === 'medium' ? meteor.width * 2.7 : meteor.width * 1.35
        context.beginPath()
        context.moveTo(tailX, tailY)
        context.lineTo(meteor.x, meteor.y)
        context.stroke()
        if (meteor.kind === 'medium') {
          context.strokeStyle = `rgba(246, 255, 254, ${intensity * 0.72})`
          context.lineWidth = Math.max(0.8, meteor.width * 0.65)
          context.beginPath()
          context.moveTo(meteor.x - unitX * meteor.length * 0.34, meteor.y - unitY * meteor.length * 0.34)
          context.lineTo(meteor.x, meteor.y)
          context.stroke()
        }
      }

      if (!isGrandStyle) {
        context.fillStyle = `rgba(${headRgb}, ${Math.min(1, intensity * 1.2)})`
        context.beginPath()
        context.ellipse(
          meteor.x,
          meteor.y,
          meteor.width * 1.7,
          meteor.width * 0.68,
          Math.atan2(unitY, unitX),
          0,
          Math.PI * 2,
        )
        context.fill()
      }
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
        for (const spark of sparks) {
          if (!spark.active) continue
          const alpha = spark.alpha * Math.max(0, 1 - spark.age / spark.life)
          context.globalAlpha = alpha
          context.fillStyle = spark.color
          context.beginPath()
          context.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2)
          context.fill()
        }
        for (const meteor of meteors) drawMeteor(meteor)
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
