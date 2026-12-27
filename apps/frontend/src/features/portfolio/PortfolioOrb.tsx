import { useEffect, useRef } from 'react'

interface PortfolioOrbProps {
  active: boolean
}

export function PortfolioOrb({ active }: PortfolioOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const compactDevice = window.innerWidth <= 780 || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
    const navigatorProfile = navigator as Navigator & {
      deviceMemory?: number
      connection?: { saveData?: boolean }
    }
    const lowPowerDevice = navigatorProfile.connection?.saveData === true
      || (navigatorProfile.deviceMemory !== undefined && navigatorProfile.deviceMemory <= 4)
      || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
    if (reducedMotion || compactDevice || lowPowerDevice) return

    let alive = true
    let frame = 0
    let lastFrame = 0
    let renderer: import('three').WebGLRenderer | undefined
    let scene: import('three').Scene | undefined
    let camera: import('three').PerspectiveCamera | undefined
    let orbitGroup: import('three').Group | undefined
    let observer: ResizeObserver | undefined
    let isVisible = true
    const importTimer = window.setTimeout(() => { void initialize() }, 900)

    const initialize = async () => {
      try {
        const THREE = await import('three')
        if (!alive) return

        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, depth: true, stencil: false, powerPreference: 'low-power' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15))
        renderer.setClearColor(0x000000, 0)
        scene = new THREE.Scene()
        camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20)
        camera.position.z = 4
        orbitGroup = new THREE.Group()
        scene.add(orbitGroup)

        const inner = new THREE.Mesh(
          new THREE.SphereGeometry(0.58, 16, 12),
          new THREE.MeshBasicMaterial({ color: 0x14303a, transparent: true, opacity: 0.8 })
        )
        const wire = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.78, 2),
          new THREE.MeshBasicMaterial({ color: 0x8be9d5, wireframe: true, transparent: true, opacity: 0.26 })
        )
        orbitGroup.add(inner, wire)

        for (const rotation of [[0.9, 0.15, 0], [0.2, 1.1, 0.7]] as const) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.04, 0.006, 4, 112),
            new THREE.MeshBasicMaterial({ color: 0x7edbd3, transparent: true, opacity: 0.44 })
          )
          ring.rotation.set(rotation[0], rotation[1], rotation[2])
          orbitGroup.add(ring)
        }

        const resize = () => {
          if (!renderer || !camera) return
          const size = Math.max(1, Math.min(host.clientWidth, host.clientHeight))
          camera.aspect = 1
          camera.updateProjectionMatrix()
          renderer.setSize(size, size, false)
        }
        const animate = (time: number) => {
          if (!alive || document.visibilityState === 'hidden') {
            frame = 0
            return
          }
          if (time - lastFrame >= 1000 / 30 && renderer && scene && camera && orbitGroup) {
            const frameScale = lastFrame ? Math.min((time - lastFrame) / (1000 / 30), 2) : 1
            lastFrame = time
            orbitGroup.rotation.y += 0.00125 * frameScale
            orbitGroup.rotation.x += 0.00043 * frameScale
            renderer.render(scene, camera)
          }
          frame = window.requestAnimationFrame(animate)
        }
        const start = () => {
          if (!frame && isVisible && document.visibilityState !== 'hidden') {
            lastFrame = 0
            frame = window.requestAnimationFrame(animate)
          }
        }
        const onIntersectionChange = (entries: IntersectionObserverEntry[]) => {
          isVisible = entries[0]?.isIntersecting ?? false
          if (!isVisible && frame) {
            window.cancelAnimationFrame(frame)
            frame = 0
          } else if (isVisible) {
            start()
          }
        }
        const onVisibilityChange = () => {
          if (document.visibilityState === 'hidden') {
            if (frame) window.cancelAnimationFrame(frame)
            frame = 0
          } else start()
        }

        resize()
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(resize)
          observer.observe(host)
        } else {
          window.addEventListener('resize', resize, { passive: true })
        }
        const visibilityObserver = typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(onIntersectionChange, { threshold: 0 })
          : undefined
        visibilityObserver?.observe(host)
        document.addEventListener('visibilitychange', onVisibilityChange)
        start()

        cleanupScene = () => {
          document.removeEventListener('visibilitychange', onVisibilityChange)
          window.removeEventListener('resize', resize)
          observer?.disconnect()
          visibilityObserver?.disconnect()
          if (frame) window.cancelAnimationFrame(frame)
          scene?.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return
            object.geometry.dispose()
            const materials = Array.isArray(object.material) ? object.material : [object.material]
            materials.forEach((material) => material.dispose())
          })
          renderer?.dispose()
        }
      } catch {
        // The CSS orbital fallback remains visible when WebGL is unavailable.
      }
    }

    let cleanupScene = () => {}
    return () => {
      alive = false
      window.clearTimeout(importTimer)
      cleanupScene()
    }
  }, [active])

  return <canvas ref={canvasRef} className="portfolio-orbit-webgl" aria-hidden="true" />
}
