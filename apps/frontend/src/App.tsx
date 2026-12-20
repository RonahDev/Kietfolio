import { useState, useEffect, lazy, Suspense } from 'react'
import { LanguageProvider, AuthProvider, WhaleCinematicProvider, PerformanceProvider } from '@/context'
import { useWhaleCinematic, useLanguage, useAuth } from '@/hooks'
import { isReducedMotion } from '@/animations'
import { Navbar, Footer, PlatformNavDock } from '@/components/layout'
import {
  LightningAtmosphere,
  PageIntroLoader,
  WhaleController,
  ScrollToTop,
  PerformanceMonitorBadge,
} from '@/components/ui'
import { AuthModal } from '@/components/auth'
import { OceanWhaleScene, GlobalParticleField } from '@/three'
import { HeroSection } from '@/features/hero'
import { EntertainmentHubSection } from '@/features/entertainment'
import { AboutSection } from '@/features/about'
import { ProjectsSection } from '@/features/projects'
import { ExperienceSection } from '@/features/experience'
import { SkillsSection } from '@/features/skills'
import { PrinciplesSection } from '@/features/principles'
import { GuestbookSection } from '@/features/guestbook'
import { ContactSection } from '@/features/contact'
import { usePayment } from '@/features/payment/hooks/usePayment'

// Code splitting & dynamic lazy loading for heavy on-demand modal features
const ChatWidget = lazy(() =>
  import('@/features/chatbot').then((m) => ({
    default: m.ChatWidget,
  }))
)
const AdminDashboardModal = lazy(() =>
  import('@/features/admin/components/AdminDashboardModal').then((m) => ({
    default: m.AdminDashboardModal,
  }))
)
const DonateModal = lazy(() =>
  import('@/features/payment/components/DonateModal').then((m) => ({
    default: m.DonateModal,
  }))
)
const PaymentResultModal = lazy(() =>
  import('@/features/payment/components/PaymentResultModal').then((m) => ({
    default: m.PaymentResultModal,
  }))
)
const VipUpgradeModal = lazy(() =>
  import('@/features/vip').then((m) => ({
    default: m.VipUpgradeModal,
  }))
)
const CinemaStreamHub = lazy(() =>
  import('@/features/cinema').then((m) => ({
    default: m.CinemaStreamHub,
  }))
)
const MusicTheaterHub = lazy(() =>
  import('@/features/music').then((m) => ({
    default: m.MusicTheaterHub,
  }))
)
const AdminLayout = lazy(() =>
  import('@/features/admin/layouts/AdminLayout').then((m) => ({
    default: m.AdminLayout,
  }))
)

export function AppContent() {
  const { language } = useLanguage()
  const { user } = useAuth()
  const { isCinematicActive, triggerWhaleCinematic, skipWhaleCinematic } = useWhaleCinematic()
  const [currentView, setCurrentView] = useState<'portfolio' | 'cinema' | 'music' | 'admin'>(() => {
    if (typeof window === 'undefined') return 'portfolio'
    if (window.location.hash === '#admin' || window.location.search.includes('view=admin')) {
      return 'admin'
    }
    if (window.location.hash === '#music' || window.location.search.includes('view=music')) {
      return 'music'
    }
    return window.location.hash === '#cinema' || window.location.search.includes('view=cinema')
      ? 'cinema'
      : 'portfolio'
  })

  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        setCurrentView('admin')
      } else if (window.location.hash === '#music') {
        setCurrentView('music')
      } else if (window.location.hash === '#cinema') {
        setCurrentView('cinema')
      } else if (window.location.hash === '' || window.location.hash === '#') {
        setCurrentView('portfolio')
      }
    }

    const handleNavigateView = (e: Event) => {
      const customEvent = e as CustomEvent<{ view: 'portfolio' | 'cinema' | 'music' | 'admin' }>
      if (customEvent.detail?.view) {
        setCurrentView(customEvent.detail.view)
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    window.addEventListener('kietfolio:navigate-view', handleNavigateView)
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('kietfolio:navigate-view', handleNavigateView)
    }
  }, [])

  const [isIntroReady, setIsIntroReady] = useState(() => {
    if (typeof window === 'undefined') return true
    return isReducedMotion()
  })

  // VNPay QR Donation & Mentorship Checkout State
  const {
    isOpen: isDonateOpen,
    openModal: openDonateModal,
    closeModal: closeDonateModal,
    selectedTier,
    customAmount,
    setCustomAmount,
    handleSelectTier,
    orderType,
    setOrderType,
    donorName,
    setDonorName,
    donorMessage,
    setDonorMessage,
    isLoading: isPaymentLoading,
    errorMessage: paymentError,
    calculateAmount,
    handlePayWithVnpay,
  } = usePayment(user?.displayName || '')

  useEffect(() => {
    const handleOpenDonate = (e: Event) => {
      const customEvent = e as CustomEvent<{ type?: 'coffee' | 'mentorship' | 'custom' }>
      openDonateModal(customEvent.detail?.type || 'coffee')
    }
    window.addEventListener('kietfolio:open-donate-modal', handleOpenDonate)
    return () => window.removeEventListener('kietfolio:open-donate-modal', handleOpenDonate)
  }, [openDonateModal])

  // Dedicated global keydown capture to guarantee ESC skips whale cinematic instantly under any focus state
  useEffect(() => {
    if (!isCinematicActive) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        e.key === 'Esc' ||
        e.code === 'Escape' ||
        e.keyCode === 27
      ) {
        e.preventDefault()
        e.stopPropagation()
        skipWhaleCinematic()
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [isCinematicActive, skipWhaleCinematic])

  const handleIntroComplete = (skipped = false) => {
    setIsIntroReady(true)
    if (!skipped) {
      triggerWhaleCinematic()
    }
  }

  return (
    <div className="min-h-screen bg-[#050a14] text-[#f1f5f9] flex flex-col font-sans selection:bg-[#00d2ff] selection:text-[#050a14] relative">
      {currentView === 'admin' ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#09090b] flex items-center justify-center text-[#dc2626] font-mono text-sm tracking-widest">
              ĐANG KHỞI ĐỘNG HỆ THỐNG QUẢN TRỊ ADMIN...
            </div>
          }
        >
          <AdminLayout
            onBackToCinema={() => {
              window.location.hash = '#cinema'
              setCurrentView('cinema')
            }}
          />
        </Suspense>
      ) : currentView === 'cinema' ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#08090d] flex items-center justify-center text-[#d4af70] font-mono text-sm tracking-widest">
              ĐANG KHỞI ĐỘNG RẠP CHIẾU 4K...
            </div>
          }
        >
          <CinemaStreamHub
            onBackToPortfolio={() => {
              window.location.hash = ''
              setCurrentView('portfolio')
            }}
          />
        </Suspense>
      ) : currentView === 'music' ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#101010] flex items-center justify-center text-[#C6A878] font-mono text-sm tracking-widest">
              OPENING PRIVATE MUSIC THEATER...
            </div>
          }
        >
          <MusicTheaterHub
            onBackToPortfolio={() => {
              window.location.hash = ''
              setCurrentView('portfolio')
            }}
          />
        </Suspense>
      ) : (
        <>
          {/* Cinematic GSAP Page Entrance Boot Loader */}
          <PageIntroLoader onComplete={handleIntroComplete} />

          {/* 3D Undulating Ocean Waves & Flying Cyber Whale */}
          <OceanWhaleScene />

          {/* Ambient 3D Three.js Global Particle Field */}
          <GlobalParticleField />

          {/* Interactive Cyber Cursor Atmosphere & Scroll Bar */}
          <LightningAtmosphere />

          {/* Floating Whale Controller HUD */}
          <WhaleController />

          {/* Floating Smooth Scroll to Top Button */}
          <ScrollToTop />
          <PerformanceMonitorBadge />

          {/* Oceanic Whale Cinematic Status & Skip HUD */}
          {isCinematicActive && (
            <div
              className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#00d2ff]/35 bg-[#071426]/95 px-4 py-2.5 text-sm text-[#e6faff] shadow-xl shadow-black/40 backdrop-blur-md"
              role="status"
              aria-live="polite"
            >
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#00d2ff]" />
              <span>{language === 'vi' ? 'Cá voi đang trồi lên' : 'The whale is surfacing'}</span>
              <button
                type="button"
                onClick={skipWhaleCinematic}
                className="min-h-9 rounded-full px-3 font-medium text-[#7de8ff] transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00d2ff]"
              >
                {language === 'vi' ? 'Bỏ qua' : 'Skip'}
              </button>
            </div>
          )}
          {/* All Website Information & UI Stream (Smoothly hidden when whale animation is playing) */}
          <div
            className={`flex-1 flex flex-col transition-all duration-700 ease-out ${
              isCinematicActive
                ? 'opacity-0 pointer-events-none select-none invisible translate-y-3'
                : 'opacity-100 pointer-events-auto visible translate-y-0'
            }`}
            aria-hidden={isCinematicActive}
          >
            {/* Accessible Skip to Content Link */}
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#00d2ff] focus:text-[#050a14] focus:font-mono focus:text-sm focus:font-bold focus:shadow-xl focus:rounded-sm focus:outline-none"
            >
              Skip to main content
            </a>

            {/* Header & Navigation with Google Auth Status */}
            <Navbar />

            {/* Floating Platform Navigation Bar */}
            <PlatformNavDock />

            {/* Main Experience Stream */}
            <main id="main-content" className="flex-1 relative z-10">
              <HeroSection isIntroReady={isIntroReady && !isCinematicActive} />
              <EntertainmentHubSection />
              <AboutSection />
              <ProjectsSection />
              <ExperienceSection />
              <SkillsSection />
              <PrinciplesSection />
              <GuestbookSection />
              <ContactSection />
            </main>

            {/* Footer */}
            <Footer />
          </div>
        </>
      )}

      {/* Google Authentication Gateway Modal */}
      <AuthModal />

      {/* On-demand lazy-loaded widgets & modals wrapped with lightweight Suspense fallback */}
      <Suspense fallback={null}>
        {/* 24/7 Intelligent AI Assistant Chatbot */}
        <ChatWidget />

        {/* Exclusive Admin Command Center Modal for Mai Anh Kiệt */}
        <AdminDashboardModal />

        {/* VNPay QR Donation & Mentorship Checkout Modal */}
        <DonateModal
          isOpen={isDonateOpen}
          onClose={closeDonateModal}
          selectedTier={selectedTier}
          customAmount={customAmount}
          setCustomAmount={setCustomAmount}
          handleSelectTier={handleSelectTier}
          orderType={orderType}
          setOrderType={setOrderType}
          donorName={donorName}
          setDonorName={setDonorName}
          donorMessage={donorMessage}
          setDonorMessage={setDonorMessage}
          isLoading={isPaymentLoading}
          errorMessage={paymentError}
          calculateAmount={calculateAmount}
          onPayWithVnpay={handlePayWithVnpay}
        />

        {/* VIP Upgrade & Business Privilege Modal */}
        <VipUpgradeModal />

        {/* VNPay Payment Return & Receipt Modal */}
        <PaymentResultModal />
      </Suspense>
    </div>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <WhaleCinematicProvider>
          <PerformanceProvider>
            <AppContent />
          </PerformanceProvider>
        </WhaleCinematicProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
