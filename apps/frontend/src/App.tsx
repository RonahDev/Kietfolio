import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider, LanguageProvider, PerformanceProvider } from '@/context'
import { useAuth } from '@/hooks'
import { AuthModal } from '@/components/auth'
import { PortfolioPage } from '@/features/portfolio'
import { usePayment } from '@/features/payment/hooks/usePayment'

const ChatWidget = lazy(() => import('@/features/chatbot').then((module) => ({ default: module.ChatWidget })))
const AdminDashboardModal = lazy(() => import('@/features/admin/components/AdminDashboardModal').then((module) => ({ default: module.AdminDashboardModal })))
const DonateModal = lazy(() => import('@/features/payment/components/DonateModal').then((module) => ({ default: module.DonateModal })))
const PaymentResultModal = lazy(() => import('@/features/payment/components/PaymentResultModal').then((module) => ({ default: module.PaymentResultModal })))
const VipUpgradeModal = lazy(() => import('@/features/vip').then((module) => ({ default: module.VipUpgradeModal })))
const CinemaStreamHub = lazy(() => import('@/features/cinema').then((module) => ({ default: module.CinemaStreamHub })))
const MusicTheaterHub = lazy(() => import('@/features/music').then((module) => ({ default: module.MusicTheaterHub })))
const AdminLayout = lazy(() => import('@/features/admin/layouts/AdminLayout').then((module) => ({ default: module.AdminLayout })))

type AppView = 'portfolio' | 'cinema' | 'music' | 'admin'

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'portfolio'
  const requestedView = new URLSearchParams(window.location.search).get('view')
  const hash = window.location.hash.slice(1)
  const view = requestedView || hash
  return view === 'cinema' || view === 'music' || view === 'admin' ? view : 'portfolio'
}

function AppContent() {
  const { user } = useAuth()
  const [currentView, setCurrentView] = useState<AppView>(getInitialView)
  const payment = usePayment(user?.displayName || '')
  const { openModal } = payment

  useEffect(() => {
    const syncFromLocation = () => setCurrentView(getInitialView())
    const syncFromNavigationEvent = (event: Event) => {
      const view = (event as CustomEvent<{ view?: AppView }>).detail?.view
      if (view) setCurrentView(view)
    }

    window.addEventListener('hashchange', syncFromLocation)
    window.addEventListener('kietfolio:navigate-view', syncFromNavigationEvent)
    return () => {
      window.removeEventListener('hashchange', syncFromLocation)
      window.removeEventListener('kietfolio:navigate-view', syncFromNavigationEvent)
    }
  }, [])

  useEffect(() => {
    const handleOpenDonate = (event: Event) => {
      const type = (event as CustomEvent<{ type?: 'coffee' | 'mentorship' | 'custom' }>).detail?.type
      openModal(type || 'coffee')
    }
    window.addEventListener('kietfolio:open-donate-modal', handleOpenDonate)
    return () => window.removeEventListener('kietfolio:open-donate-modal', handleOpenDonate)
  }, [openModal])

  return (
    <div className="min-h-screen bg-[#0b0d10] text-[#edf1f5]">
      {currentView === 'admin' ? (
        <Suspense fallback={<AppLoading label="Đang mở khu vực quản trị…" />}>
          <AdminLayout onBackToCinema={() => { window.location.hash = '#cinema'; setCurrentView('cinema') }} />
        </Suspense>
      ) : currentView === 'cinema' ? (
        <Suspense fallback={<AppLoading label="Đang mở khu vực phim…" />}>
          <CinemaStreamHub onBackToPortfolio={() => { window.location.hash = ''; setCurrentView('portfolio') }} />
        </Suspense>
      ) : currentView === 'music' ? (
        <Suspense fallback={<AppLoading label="Đang mở khu vực âm nhạc…" />}>
          <MusicTheaterHub onBackToPortfolio={() => { window.location.hash = ''; setCurrentView('portfolio') }} />
        </Suspense>
      ) : (
        <PortfolioPage />
      )}

      <AuthModal />
      <Suspense fallback={null}>
        <ChatWidget />
        <AdminDashboardModal />
        <DonateModal
          isOpen={payment.isOpen}
          onClose={payment.closeModal}
          selectedTier={payment.selectedTier}
          customAmount={payment.customAmount}
          setCustomAmount={payment.setCustomAmount}
          handleSelectTier={payment.handleSelectTier}
          orderType={payment.orderType}
          setOrderType={payment.setOrderType}
          donorName={payment.donorName}
          setDonorName={payment.setDonorName}
          donorMessage={payment.donorMessage}
          setDonorMessage={payment.setDonorMessage}
          isLoading={payment.isLoading}
          errorMessage={payment.errorMessage}
          calculateAmount={payment.calculateAmount}
          onPayWithVnpay={payment.handlePayWithVnpay}
        />
        <VipUpgradeModal />
        <PaymentResultModal />
      </Suspense>
    </div>
  )
}

function AppLoading({ label }: { label: string }) {
  return <div className="flex min-h-screen items-center justify-center bg-[#0b0d10] px-6 text-sm text-slate-300" role="status">{label}</div>
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <PerformanceProvider>
          <AppContent />
        </PerformanceProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
