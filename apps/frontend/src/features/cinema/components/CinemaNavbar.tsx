import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronDown,
  Clapperboard,
  Compass,
  Crown,
  Film,
  Grid2X2,
  House,
  Menu,
  Music2,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
  UserRound,
  X,
} from 'lucide-react'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { CINEMA_GENRE_GROUPS } from '../data/moviesData'
import { useCinema } from '../hooks/useCinema'
import type { CinemaViewTab } from '../types/cinema'

interface CinemaNavbarProps {
  onBackToPortfolio: () => void
  isSidebarCollapsed: boolean
  onToggleSidebar: () => void
}

const NAV_ITEMS: Array<{
  tab: CinemaViewTab
  label: string
  icon: React.ComponentType<{ className?: string; size?: number }>
}> = [
  { tab: 'all', label: 'Trang chủ', icon: House },
  { tab: 'explore', label: 'Khám phá', icon: Compass },
  { tab: 'theatrical', label: 'Chiếu rạp', icon: Clapperboard },
  { tab: 'movies', label: 'Phim lẻ', icon: Film },
  { tab: 'series', label: 'Phim bộ', icon: Grid2X2 },
  { tab: 'trending', label: 'Thịnh hành', icon: TrendingUp },
  { tab: 'top-rated', label: 'Đánh giá cao', icon: Star },
  { tab: 'watchlist', label: 'Danh sách của tôi', icon: Bookmark },
]

export const CinemaNavbar: React.FC<CinemaNavbarProps> = ({
  onBackToPortfolio,
  isSidebarCollapsed,
  onToggleSidebar,
}) => {
  const {
    activeTab,
    setActiveTab,
    selectedGenre,
    setSelectedGenre,
    searchQuery,
    setSearchQuery,
    watchlist,
    triggerCurtainReplay,
  } = useCinema()
  const { user, isVip, isAdmin, openVipModal, openAuthModal, signOutUser } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isGenreOpen, setIsGenreOpen] = useState(false)
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const selectTab = (tab: CinemaViewTab) => {
    setActiveTab(tab)
    setSelectedGenre('all')
    setSearchQuery('')
    setIsGenreOpen(false)
    setIsMobileMenuOpen(false)
  }

  const selectGenre = (genreId: string) => {
    setSelectedGenre(genreId)
    setActiveTab('explore')
    setSearchQuery('')
    setIsGenreOpen(false)
    setIsMobileMenuOpen(false)
  }

  const navigateToView = (view: 'music' | 'admin') => {
    window.location.hash = view
    window.dispatchEvent(new CustomEvent('kietfolio:navigate-view', { detail: { view } }))
    setIsMobileMenuOpen(false)
    setIsAccountOpen(false)
  }

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false)
        setIsGenreOpen(false)
        setIsAccountOpen(false)
        searchInputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  return (
    <>
      <header className="cinema-topbar">
        <div className="cinema-topbar-inner">
          <div className="cinema-mobile-brandline">
            <button
              type="button"
              className="cinema-icon-button cinema-mobile-menu-trigger"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Mở menu CinemaStream"
              aria-expanded={isMobileMenuOpen}
            >
              <Menu size={19} />
            </button>
            <button type="button" className="cinema-mobile-brand" onClick={() => selectTab('all')}>
              <span className="cinema-brand-mark">K</span>
              <span>Cinema<span>Stream</span></span>
            </button>
            <button
              type="button"
              className="cinema-icon-button cinema-account-trigger"
              onClick={() => user ? setIsAccountOpen((open) => !open) : openAuthModal('signin')}
              aria-label={user ? 'Mở tài khoản' : 'Đăng nhập'}
            >
              {user?.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
              ) : (
                <UserRound size={18} />
              )}
            </button>
          </div>

          <div className="cinema-search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm phim, đạo diễn, diễn viên..."
              aria-label="Tìm phim, đạo diễn hoặc diễn viên"
            />
            {searchQuery && (
              <button
                type="button"
                className="cinema-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa nội dung tìm kiếm"
              >
                <X size={15} />
              </button>
            )}
            <button
              type="button"
              className="cinema-search-shortcut"
              onClick={() => searchInputRef.current?.focus()}
              title="Tìm kiếm phim"
              aria-label="Tìm kiếm phim"
            >
              Ctrl + K
            </button>
          </div>

          <div className="cinema-topbar-actions">
            <button
              type="button"
              onClick={() => navigateToView('music')}
              className="cinema-top-action cinema-music-action"
              title="Mở khu vực nghe nhạc"
              aria-label="Mở khu vực nghe nhạc"
            >
              <Music2 size={17} />
              <span>Âm nhạc</span>
            </button>
            <button
              type="button"
              onClick={triggerCurtainReplay}
              className="cinema-icon-button cinema-replay-action"
              title="Mở lại màn rạp chiếu"
              aria-label="Mở lại màn rạp chiếu"
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              className="cinema-vip-action"
              onClick={openVipModal}
              aria-label={isVip ? 'Thông tin hội viên VIP' : 'Nâng cấp VIP'}
            >
              <Crown size={16} />
              <span>{isVip ? 'VIP' : 'Nâng cấp VIP'}</span>
            </button>
            <div className="cinema-account-wrap">
              <button
                type="button"
                className={`cinema-account-trigger ${isAccountOpen ? 'is-open' : ''}`}
                onClick={() => user ? setIsAccountOpen((open) => !open) : openAuthModal('signin')}
                aria-label={user ? `Tài khoản ${user.displayName || ''}` : 'Đăng nhập'}
                aria-expanded={Boolean(user && isAccountOpen)}
              >
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <UserRound size={18} />
                )}
                <span className="cinema-account-label">{user?.displayName || 'Đăng nhập'}</span>
                <ChevronDown size={14} className="cinema-account-chevron" />
              </button>
              {user && isAccountOpen && (
                <div className="cinema-account-menu" role="menu">
                  <div className="cinema-account-summary">
                    <strong>{user.displayName || 'Thành viên'}</strong>
                    <span>{user.email}</span>
                    {isVip && <small><Crown size={12} /> Hội viên VIP</small>}
                  </div>
                  {isAdmin && (
                    <button type="button" role="menuitem" onClick={() => navigateToView('admin')}>
                      <Shield size={15} /> Bảng quản trị
                    </button>
                  )}
                  <button type="button" role="menuitem" onClick={() => void signOutUser()}>
                    <ArrowLeft size={15} /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {isMobileMenuOpen && (
        <button
          type="button"
          className="cinema-drawer-backdrop"
          aria-label="Đóng menu"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`cinema-sidebar ${isMobileMenuOpen ? 'is-mobile-open' : ''}`}
        data-collapsed={isSidebarCollapsed}
        aria-label="Điều hướng CinemaStream"
      >
        <div className="cinema-sidebar-head">
          <button type="button" className="cinema-brand" onClick={() => selectTab('all')}>
            <span className="cinema-brand-mark">K</span>
            <span className="cinema-brand-copy">
              <strong>Cinema<span>Stream</span></strong>
              <small>Watch · Enjoy · Dream</small>
            </span>
          </button>
          <button
            type="button"
            className="cinema-icon-button cinema-sidebar-collapse"
            onClick={onToggleSidebar}
            aria-label={isSidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            title={isSidebarCollapsed ? 'Mở rộng' : 'Thu gọn'}
          >
            <ChevronDown size={16} />
          </button>
          <button
            type="button"
            className="cinema-icon-button cinema-sidebar-close"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="cinema-sidebar-nav" aria-label="Danh mục phim">
          <span className="cinema-nav-caption">Khám phá</span>
          {NAV_ITEMS.map(({ tab, label, icon: Icon }) => {
            const active = activeTab === tab && selectedGenre === 'all'
            return (
              <button
                key={tab}
                type="button"
                className={`cinema-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => selectTab(tab)}
                title={isSidebarCollapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
                {tab === 'watchlist' && watchlist.length > 0 && (
                  <small>{watchlist.length}</small>
                )}
                {active && <i aria-hidden="true" />}
              </button>
            )
          })}

          <div className="cinema-genre-nav">
            <button
              type="button"
              className={`cinema-nav-item ${selectedGenre !== 'all' ? 'is-active' : ''}`}
              onClick={() => setIsGenreOpen((open) => !open)}
              aria-expanded={isGenreOpen}
              aria-controls="cinema-genre-panel"
              title={isSidebarCollapsed ? 'Thể loại' : undefined}
            >
              <Grid2X2 size={18} />
              <span>{selectedGenre === 'all' ? 'Thể loại' : 'Thể loại đã chọn'}</span>
              <ChevronDown size={14} className="cinema-nav-chevron" />
            </button>
            {isGenreOpen && (
              <div className="cinema-genre-panel" id="cinema-genre-panel">
                <button
                  type="button"
                  className={selectedGenre === 'all' ? 'is-selected' : ''}
                  onClick={() => selectGenre('all')}
                >
                  <span>Tất cả thể loại</span>
                  {selectedGenre === 'all' && <Check size={14} />}
                </button>
                {CINEMA_GENRE_GROUPS.map((group) => (
                  <div className="cinema-genre-group" key={group.id}>
                    <span>{group.labelVi}</span>
                    {group.genres.map((genre) => (
                      <button
                        type="button"
                        key={genre.id}
                        className={selectedGenre === genre.id ? 'is-selected' : ''}
                        onClick={() => selectGenre(genre.id)}
                      >
                        <span>{genre.labelVi}</span>
                        {genre.badge && <small>{genre.badge}</small>}
                        {selectedGenre === genre.id && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </nav>

        <div className="cinema-sidebar-bottom">
          <div className="cinema-vip-card">
            <div className="cinema-vip-card-icon"><Crown size={18} /></div>
            <div className="cinema-vip-card-copy">
              <strong>{isVip ? 'Hội viên VIP' : 'Nâng cấp VIP'}</strong>
              <span>Trải nghiệm xem phim chất lượng cao.</span>
              <button type="button" onClick={openVipModal}>
                {isVip ? 'Xem quyền lợi' : 'Khám phá VIP'} <Sparkles size={13} />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="cinema-portfolio-link"
            onClick={onBackToPortfolio}
            title="Quay lại Portfolio chính của Mai Anh Kiệt"
          >
            <ArrowLeft size={16} />
            <span>Về Portfolio</span>
          </button>

          <div className="cinema-sidebar-profile">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="cinema-profile-placeholder"><UserRound size={17} /></span>
            )}
            <div>
              <strong>{user?.displayName || 'Khách xem phim'}</strong>
              <span>{user ? (isAdmin ? 'Quản trị viên' : isVip ? 'Hội viên VIP' : 'Thành viên') : 'Đăng nhập để lưu phim'}</span>
            </div>
            {!user && (
              <button type="button" onClick={() => openAuthModal('signin')} aria-label="Đăng nhập">
                <ArrowLeft size={15} />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
