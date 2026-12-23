import React, { useEffect, useRef, useState, useCallback } from 'react'
import gsap from 'gsap'
import { isReducedMotion } from '@/animations'
import { profileData } from '@/data'
import { SITE_CONFIG } from '@/config'
import { useLanguage } from '@/hooks'
import { Sparkles } from 'lucide-react'

const BOOT_STAGES_VI: readonly string[] = [
  'Đang khởi động Kietfolio v' + SITE_CONFIG.version,
  'Đang chuẩn bị hiệu ứng đại dương',
  'Đang tải nội dung portfolio',
  'Sẵn sàng — chào mừng bạn!',
] as const

const BOOT_STAGES_EN: readonly string[] = [
  'Starting Kietfolio v' + SITE_CONFIG.version,
  'Preparing the ocean animation',
  'Loading portfolio content',
  'Ready — welcome!',
] as const
interface PageIntroLoaderProps {
  onComplete: (skipped?: boolean) => void
}

export const PageIntroLoader: React.FC<PageIntroLoaderProps> = ({ onComplete }) => {
  const { language } = useLanguage()
  const bootStages = language === 'vi' ? BOOT_STAGES_VI : BOOT_STAGES_EN
  const containerRef = useRef<HTMLDivElement>(null)
  const progressLineRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)
  const statusTextRef = useRef<HTMLParagraphElement>(null)
  const onCompleteRef = useRef(onComplete)
  const isFinishingRef = useRef(false)
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    return isReducedMotion()
  })

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const finishIntro = useCallback((isSkip = false) => {
    if (isFinishingRef.current) return
    isFinishingRef.current = true

    if (!containerRef.current) {
      setIsDismissed(true)
      onCompleteRef.current(isSkip)
      return
    }

    onCompleteRef.current(isSkip)
    gsap.to(containerRef.current, {
      yPercent: -100,
      duration: isSkip ? 0.35 : 0.85,
      ease: 'expo.inOut',
      onComplete: () => {
        setIsDismissed(true)
      },
    })
  }, [])

  useEffect(() => {
    if (isDismissed) return

    const ctx = gsap.context(() => {
      const progressObj = { value: 0 }

      const tl = gsap.timeline({
        onComplete: finishIntro,
      })

      // Stage 1: Entrance of HUD elements
      tl.from('.intro-hud-element', {
        opacity: 0,
        y: 20,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power3.out',
      })

      // Stage 2: Smooth progress bar & counter tween
      tl.to(
        progressObj,
        {
          value: 100,
          duration: 1.1,
          ease: 'power2.inOut',
          onUpdate: () => {
            const current = Math.round(progressObj.value)
            if (percentTextRef.current) {
              percentTextRef.current.textContent = `${current}%`
            }
            if (progressLineRef.current) {
              progressLineRef.current.style.width = `${current}%`
            }
            if (statusTextRef.current) {
              const stageIdx = Math.min(
                Math.floor((current / 100) * bootStages.length),
                bootStages.length - 1
              )
              statusTextRef.current.textContent = bootStages[stageIdx]
            }
          },
        },
        '-=0.2'
      )

      // Stage 3: Hold 100% briefly for visual clarity
      tl.to({}, { duration: 0.15 })
    }, containerRef)

    // Keyboard shortcut to skip intro
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        e.key === 'Esc' ||
        e.code === 'Escape' ||
        e.keyCode === 27 ||
        e.key === ' ' ||
        e.key === 'Enter'
      ) {
        finishIntro(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      ctx.revert()
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isDismissed, bootStages, finishIntro])

  if (isDismissed) return null

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#050a14] flex flex-col justify-between items-center p-5 sm:p-8 select-none overflow-hidden"
      aria-label={language === 'vi' ? 'Màn hình chào mừng' : 'Welcome screen'}
      aria-labelledby="intro-title"
      role="dialog"
      aria-modal="true"
    >
      {/* Background Ambience & Scanline */}
      <div className="absolute inset-0 bg-tech-grid opacity-25 pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[30rem] bg-[#00d2ff]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Status */}
      <div className="w-full max-w-5xl flex items-center justify-between text-xs font-mono text-[#94a3b8] relative z-10 intro-hud-element">
        <span className="tracking-wide font-semibold text-[#00d2ff]">KIETFOLIO</span>
        <span>{language === 'vi' ? 'ĐANG CHUẨN BỊ' : 'GETTING READY'}</span>
      </div>

      {/* Center Stage: Name & Progress Bar */}
      <div className="w-full max-w-md my-auto space-y-6 text-center relative z-10">
        <div className="space-y-2 intro-hud-element">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0a1224] border border-[#172847] text-[11px] font-mono text-[#00d2ff]">
            <Sparkles className="w-3 h-3 animate-spin" />
            <span className="tracking-widest uppercase">
              {language === 'vi' ? 'ĐANG CHUẨN BỊ TRẢI NGHIỆM' : 'GETTING THINGS READY'}
            </span>
          </div>

          <h1 id="intro-title" className="text-3xl sm:text-4xl font-extrabold font-['Plus_Jakarta_Sans',sans-serif] tracking-tight text-[#f1f5f9]">
            {profileData.fullName}
          </h1>
          <p className="font-mono text-xs text-[#64748b] tracking-wider uppercase">
            {profileData.roleTitle[language]}
          </p>
        </div>

        {/* Cyber Progress Track */}
        <div className="space-y-2 intro-hud-element">
          <div className="flex items-center justify-between font-mono text-xs">
            <span
              ref={statusTextRef}
              aria-live="polite"
              className="text-[#94a3b8] text-left truncate max-w-[280px]"
            >
              {bootStages[0]}
            </span>
            <span
              ref={percentTextRef}
              className="text-[#00d2ff] font-bold ml-2"
            >
              0%
            </span>
          </div>

          <div className="w-full h-1.5 bg-[#0f1b33] rounded-full overflow-hidden border border-[#172847] relative">
            <div
              ref={progressLineRef}
              className="h-full w-0 bg-gradient-to-r from-[#0284c7] via-[#00d2ff] to-[#38bdf8] shadow-[0_0_12px_#00d2ff] transition-all"
            />
          </div>
        </div>
      </div>

      {/* Bottom Footer & Skip Trigger */}
      <div className="w-full max-w-5xl flex items-center justify-between text-xs font-mono text-[#64748b] relative z-10 intro-hud-element">
        <span className="hidden sm:inline">{language === 'vi' ? 'Portfolio · Phim · Âm nhạc' : 'Portfolio · Movies · Music'}</span>
        <button
          type="button"
          onClick={() => finishIntro(true)}
          className="min-h-11 px-4 rounded-full border border-[#00d2ff]/40 bg-[#00d2ff]/10 text-[#7de8ff] hover:bg-[#00d2ff]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00d2ff] transition-colors cursor-pointer font-mono text-xs"
        >
          {language === 'vi' ? 'Bỏ qua' : 'Skip'}
        </button>
      </div>

      {/* Trailing Cyber Accent Laser Line */}
      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#00d2ff] to-transparent shadow-[0_0_15px_#00d2ff]" />
    </div>
  )
}
