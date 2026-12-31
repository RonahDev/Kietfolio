import React, { useEffect, useMemo, useState } from 'react'
import { CinemaProvider } from './context/CinemaContext'
import { useCinema } from './hooks/useCinema'
import { CinemaIntro } from './scenes/CinemaIntro'
import { CinemaNavbar } from './components/CinemaNavbar'
import { CinemaHero } from './components/CinemaHero'
import { CinemaCarouselRow } from './components/CinemaCarouselRow'
import { CinemaMovieCard } from './components/CinemaMovieCard'
import { CinemaDetailModal } from './components/CinemaDetailModal'
import { CinemaVideoPlayer } from './components/CinemaVideoPlayer'
import { CinemaFooter } from './components/CinemaFooter'
import { isMovieMatchingGenre, getGenreLabel } from './utils/genreUtils'
import { CINEMA_GENRES } from './data/moviesData'
import './cinema.css'
import {
  Flame,
  Award,
  Cpu,
  Layers,
  Clock,
  Sparkles,
  Search,
  Bookmark,
  Film,
  Heart,
  Grid2X2,
  ChevronRight,
} from 'lucide-react'

interface CinemaStreamHubProps {
  onBackToPortfolio: () => void
}

const CinemaMainContent: React.FC<CinemaStreamHubProps> = ({ onBackToPortfolio }) => {
  const {
    movies,
    isCurtainIntroActive,
    finishCurtainIntro,
    activeTab,
    selectedGenre,
    setSelectedGenre,
    setActiveTab,
    searchQuery,
    isInWatchlist,
    isConnectingStream,
    searchRemoteMovies,
  } = useCinema()

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed.length < 2) return
    const timer = window.setTimeout(() => {
      void searchRemoteMovies(trimmed)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchQuery, searchRemoteMovies])

  // Filtered movies based on genre and search
  const filteredMovies = useMemo(() => {
    const results = movies.filter((movie) => {
      // Genre filter
      if (selectedGenre !== 'all' && !isMovieMatchingGenre(movie, selectedGenre)) {
        return false
      }
      // Search query filter
      if (searchQuery.trim().length > 0) {
        const query = searchQuery.toLowerCase().trim()
        const matchesTitle = movie.title.toLowerCase().includes(query)
        const matchesSynopsis = movie.synopsis.toLowerCase().includes(query)
        const matchesDirector = movie.director.toLowerCase().includes(query)
        const matchesCast = movie.cast.some(
          (c) => c.name.toLowerCase().includes(query) || c.role.toLowerCase().includes(query)
        )
        return matchesTitle || matchesSynopsis || matchesDirector || matchesCast
      }
      // Tab filter
      if (activeTab === 'theatrical') return Boolean(movie.isTheatrical)
      if (activeTab === 'trending') return Boolean(movie.isTrending)
      if (activeTab === 'movies') return !movie.genres.includes('logistics')
      if (activeTab === 'series') return movie.genres.includes('logistics') || movie.genres.includes('cyberpunk')
      if (activeTab === 'watchlist') return isInWatchlist(movie.id)

      return true
    })
    return activeTab === 'top-rated' ? results.sort((a, b) => b.rating - a.rating) : results
  }, [movies, selectedGenre, searchQuery, activeTab, isInWatchlist])

  // Category subsets for 'all' tab
  const theatricalMovies = useMemo(() => movies.filter((m) => m.isTheatrical), [movies])
  const trendingMovies = useMemo(() => movies.filter((m) => m.isTrending), [movies])
  const awardMovies = useMemo(() => movies.filter((m) => m.isAwardWinning), [movies])
  const cyberpunkMovies = useMemo(() => movies.filter((m) => m.genres.includes('cyberpunk')), [movies])
  const logisticsMovies = useMemo(() => movies.filter((m) => m.genres.includes('logistics')), [movies])
  const continueWatching = useMemo(
    () => movies.filter((m) => (m.progressPercentage || 0) > 0),
    [movies]
  )
  const vietnameseMovies = useMemo(() => movies.filter((m) => m.isVietnamese), [movies])
  const koreanRomanceMovies = useMemo(
    () => movies.filter((m) => m.genres.includes('korean-romance')),
    [movies],
  )
  const vietnameseComedyMovies = useMemo(
    () => movies.filter((m) => m.genres.includes('vietnamese-comedy')),
    [movies],
  )
  const vietnameseTetMovies = useMemo(
    () => movies.filter((m) => m.genres.includes('tet-vietnam')),
    [movies],
  )
  const vietnameseHistoryMovies = useMemo(
    () => movies.filter((m) => m.genres.includes('vietnamese-history')),
    [movies],
  )
  const vnTheatricalMovies = useMemo(
    () => movies.filter((m) => m.isTheatrical && m.isVietnamese),
    [movies]
  )
  const animeMovies = useMemo(
    () =>
      movies.filter(
        (m) =>
          m.isAnimeTheatrical ||
          m.genres.includes('anime_theatrical') ||
          m.genres.includes('anime') ||
          Boolean(m.franchise)
      ),
    [movies]
  )
  const animatedMovies = useMemo(
    () =>
      movies.filter(
        (m) =>
          isMovieMatchingGenre(m, 'animation') &&
          !(
            m.isAnimeTheatrical ||
            m.genres.includes('anime_theatrical') ||
            m.genres.includes('anime') ||
            Boolean(m.franchise)
          )
      ),
    [movies]
  )
  const actionMovies = useMemo(
    () => movies.filter((m) => isMovieMatchingGenre(m, 'action')),
    [movies]
  )
  const apiLiveCatalogMovies = useMemo(
    () =>
      movies.filter(
        (m) =>
          m.id.startsWith('kk-api-') ||
          m.id.startsWith('kk-le-') ||
          m.id.startsWith('kk-bo-') ||
          m.id.startsWith('kk-anime-') ||
          m.id.startsWith('kk-animation-')
      ),
    [movies]
  )
  const comingSoonMovies = useMemo(() => movies.filter((m) => m.isComingSoon), [movies])

  const isBrowsingAll = activeTab === 'all' && selectedGenre === 'all' && searchQuery.trim() === ''
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  return (
    <div
      className="cinema-shell"
      data-sidebar-collapsed={isSidebarCollapsed}
      data-intro-active={isCurtainIntroActive}
    >
      {/* 3D Realistic Cinema Theater Curtain Opening Sequence */}
      {isCurtainIntroActive && <CinemaIntro onComplete={finishCurtainIntro} />}

      <div
        className="cinema-app-content"
        aria-hidden={isCurtainIntroActive}
        inert={isCurtainIntroActive}
      >
        <CinemaNavbar
          onBackToPortfolio={onBackToPortfolio}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
        />

        {/* Main Streaming Experience Stream */}
        <main className="cinema-main">
          {/* If user is on default home with no filters, show Hero + Categorized Rows */}
          {isBrowsingAll ? (
          <>
            <CinemaHero />

            <div className="cinema-genre-rail" role="group" aria-label="Chọn thể loại phim">
              <button
                type="button"
                className={`cinema-genre-chip ${selectedGenre === 'all' ? 'is-active' : ''}`}
                onClick={() => { setSelectedGenre('all'); setActiveTab('all') }}
              >
                <Grid2X2 size={15} /> Tất cả
              </button>
              {CINEMA_GENRES.slice(0, 12).map((genre) => (
                <button
                  type="button"
                  className={`cinema-genre-chip ${selectedGenre === genre.id ? 'is-active' : ''}`}
                  key={genre.id}
                  onClick={() => { setSelectedGenre(genre.id); setActiveTab('explore') }}
                >
                  {genre.labelVi}
                </button>
              ))}
              <button
                type="button"
                className="cinema-genre-more"
                onClick={() => setActiveTab('explore')}
              >
                Khám phá tất cả <ChevronRight size={14} />
              </button>
            </div>

            {/* Vietnamese Theatrical Releases Row (Phim Chiếu Rạp Việt Nam Chính Thống) */}
            {vnTheatricalMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim Chiếu Rạp Việt Nam Đặc Sắc"
                subtitle="Tuyển tập bom tấn rạp Việt: Mai, Lật Mặt 7, Đất Rừng Phương Nam, Mắt Biếc... kèm nền tảng bản quyền"
                icon={<Film className="w-5 h-5 text-rose-500" />}
                movies={vnTheatricalMovies}
              />
            )}

            {/* Anime Collection Row */}
            {animeMovies.length > 0 && (
              <CinemaCarouselRow
                title="Anime nổi bật"
                subtitle="Anime series và phim điện ảnh từ danh mục đang được cập nhật."
                icon={<Sparkles className="w-5 h-5 text-[#c4a7ff]" />}
                movies={animeMovies}
              />
            )}

            {animatedMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim hoạt hình đa quốc gia"
                subtitle="Hoạt hình gia đình và phiêu lưu từ nhiều quốc gia, đồng bộ theo thể loại của nhà cung cấp."
                icon={<Film className="w-5 h-5 text-cyan-300" />}
                movies={animatedMovies}
              />
            )}

            {/* Theatrical Release Row (Phim Chiếu Rạp Quốc Tế & Tổng Hợp) */}
            {theatricalMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim Chiếu Rạp Mới Nhất Tại Việt Nam"
                subtitle="Tuyển tập các tác phẩm điện ảnh chiếu rạp hot nhất với chất lượng cao Full HD / Vietsub"
                icon={<Film className="w-5 h-5 text-rose-500" />}
                movies={theatricalMovies}
              />
            )}

            {/* Action & Thriller Blockbuster Row (Bom Tấn Hành Động & Kịch Tính) */}
            {actionMovies.length > 0 && (
              <CinemaCarouselRow
                title="Bom Tấn Hành Động & Kịch Tính"
                subtitle="Những pha rượt đuổi nghẹt thở, đấu trí căng thẳng và võ thuật đỉnh cao"
                icon={<Flame className="w-5 h-5 text-red-500" />}
                movies={actionMovies}
              />
            )}

            {/* Trending Now Row */}
            <CinemaCarouselRow
              title="Thịnh Hành & Đang Sốt"
              subtitle="Những bộ phim được xem nhiều nhất tuần qua trên CinemaStream"
              icon={<Flame className="w-5 h-5 text-[#8b5cff]" />}
              movies={trendingMovies}
            />

            {/* Top Rated & Award-Winning Row */}
            <CinemaCarouselRow
              title="Tuyệt Tác Điện Ảnh & Giải Thưởng"
              subtitle="Điểm đánh giá từ 9.0+ với tiêu chuẩn chất lượng hình ảnh 4K HDR"
              icon={<Award className="w-5 h-5 text-[#c4a7ff]" />}
              movies={awardMovies}
            />

            {/* Live API Synced Releases Row (KKPhim Single, Series & Anime API) */}
            {apiLiveCatalogMovies.length > 0 && (
              <CinemaCarouselRow
                title="Kho Phim Lẻ, Phim Bộ & Hoạt Hình Mới Cập Nhật (API)"
                subtitle="Đồng bộ trực tiếp từ KKPhim API với đầy đủ tập phim Full HD HLS (.m3u8)"
                icon={<Sparkles className="w-5 h-5 text-amber-400" />}
                movies={apiLiveCatalogMovies}
              />
            )}

            {/* Vietnamese & Asian Stream Row (KKPhim HLS Stream) */}
            {vietnameseMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim Việt & Châu Á Trực Tuyến"
                subtitle="Luồng phát trực tiếp tốc độ cao Full HD qua KKPhim HLS Stream"
                icon={<Film className="w-5 h-5 text-[#c4a7ff]" />}
                movies={vietnameseMovies}
              />
            )}

            {koreanRomanceMovies.length > 0 && (
              <CinemaCarouselRow
                title="Tình Cảm Hàn Quốc"
                subtitle="Phim Hàn lãng mạn, tuyển theo quốc gia và thể loại từ danh mục phim trực tuyến."
                icon={<Heart className="w-5 h-5 text-rose-400" />}
                movies={koreanRomanceMovies}
              />
            )}

            {vietnameseComedyMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim Hài Việt"
                subtitle="Những tác phẩm hài Việt Nam được phân loại theo dữ liệu quốc gia và thể loại."
                icon={<Film className="w-5 h-5 text-amber-300" />}
                movies={vietnameseComedyMovies}
              />
            )}

            {vietnameseTetMovies.length > 0 && (
              <CinemaCarouselRow
                title="Phim Tết Việt"
                subtitle="Các phim Việt có chủ đề Tết, lấy từ kết quả tìm kiếm và đối chiếu quốc gia."
                icon={<Sparkles className="w-5 h-5 text-[#c4a7ff]" />}
                movies={vietnameseTetMovies}
              />
            )}

            {vietnameseHistoryMovies.length > 0 && (
              <CinemaCarouselRow
                title="Lịch Sử Việt Nam"
                subtitle="Phim Việt thuộc nhóm lịch sử, chiến tranh và cổ trang theo metadata nhà cung cấp."
                icon={<Award className="w-5 h-5 text-amber-400" />}
                movies={vietnameseHistoryMovies}
              />
            )}

            {/* Cyberpunk & Tech Realm Row */}
            <CinemaCarouselRow
              title="Vũ Trụ Cyberpunk & Mạng Lưới AI"
              subtitle="Tương lai kỹ thuật số, trí tuệ nhân tạo và thực tại ảo"
              icon={<Cpu className="w-5 h-5 text-cyan-400" />}
              movies={cyberpunkMovies}
            />

            {/* Logistics & Engineering Documentary Series (Connecting to Kiệt's real domain) */}
            <CinemaCarouselRow
              title="Kỹ Thuật Hệ Thống & Logistics Thực Chiến"
              subtitle="Tài liệu chuyên sâu về điều phối kho bãi, chuỗi cung ứng và điểm nghẽn ngày Sale"
              icon={<Layers className="w-5 h-5 text-amber-400" />}
              movies={logisticsMovies}
            />

            {/* Continue Watching Row */}
            {continueWatching.length > 0 && (
              <CinemaCarouselRow
                title="Tiếp Tục Xem"
                subtitle="Xem tiếp ngay tại thời điểm bạn đã dừng lại"
                icon={<Clock className="w-5 h-5 text-emerald-400" />}
                movies={continueWatching}
              />
            )}

            {/* Coming Soon Row */}
            {comingSoonMovies.length > 0 && (
              <CinemaCarouselRow
                title="Sắp Ra Mắt"
                subtitle="Những tác phẩm bom tấn độc quyền sắp công chiếu"
                icon={<Sparkles className="w-5 h-5 text-[#c4a7ff]" />}
                movies={comingSoonMovies}
              />
            )}
          </>
          ) : (
          /* Filtered Grid View (Search, Genre selection, Watchlist, or Tab navigation) */
          <div className="cinema-results-page">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-[#171f45]">
              <div>
                <h2 className="text-xl sm:text-3xl font-bold font-['Plus_Jakarta_Sans',sans-serif] text-white">
                  {searchQuery.trim()
                    ? `Kết quả tìm kiếm cho: "${searchQuery}"`
                    : activeTab === 'watchlist'
                    ? 'Danh Sách Phim Yêu Thích Của Tôi'
                    : activeTab === 'theatrical'
                    ? 'Tác Phẩm Điện Ảnh Chiếu Rạp Mới Nhất'
                    : activeTab === 'trending'
                    ? 'Phim Thịnh Hành Trên Toàn Cầu'
                    : activeTab === 'series'
                    ? 'Phim Bộ & Tài Liệu Kỹ Thuật'
                    : activeTab === 'explore'
                    ? 'Khám Phá Phim'
                    : activeTab === 'top-rated'
                    ? 'Phim Được Đánh Giá Cao'
                    : selectedGenre !== 'all'
                    ? `Thể Loại: ${getGenreLabel(selectedGenre).toUpperCase()}`
                    : 'Bộ Sưu Tập Phim Điện Ảnh'}
                </h2>
                <p className="text-xs font-mono text-[#a1a1aa] mt-1">
                  Tìm thấy {filteredMovies.length} kết quả phù hợp
                </p>
              </div>
            </div>

            {filteredMovies.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-6">
                {filteredMovies.map((movie) => (
                  <div key={movie.id} className="flex justify-center">
                    <CinemaMovieCard movie={movie} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-24 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#101735] border border-[#171f45] flex items-center justify-center mx-auto text-[#a1a1aa]">
                  {activeTab === 'watchlist' ? (
                    <Bookmark className="w-8 h-8 text-[#c4a7ff]" />
                  ) : (
                    <Search className="w-8 h-8 text-[#8b5cff]" />
                  )}
                </div>
                <h3 className="text-lg font-bold text-white font-mono">
                  {activeTab === 'watchlist'
                    ? 'Danh sách của bạn đang trống'
                    : 'Không tìm thấy bộ phim phù hợp'}
                </h3>
                <p className="text-xs font-mono text-[#a1a1aa] max-w-md mx-auto">
                  {activeTab === 'watchlist'
                    ? 'Hãy khám phá các bộ phim và bấm dấu cộng (+) trên poster để lưu vào danh sách xem sau.'
                    : 'Hãy thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc thể loại hiện tại.'}
                </p>
              </div>
            )}
          </div>
          )}
        </main>

        {/* KKPhim Stream Connection Overlay */}
        {isConnectingStream && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          role="status"
          aria-live="polite"
        >
          <div className="w-16 h-16 rounded-full border-4 border-[#8b5cff] border-t-[#c4a7ff] animate-spin" />
          <h4 className="mt-5 text-sm sm:text-base font-mono text-[#c4a7ff] font-bold tracking-widest uppercase">
            ĐANG KẾT NỐI LUỒNG PHÁT 4K HLS TỪ KKPHIM...
          </h4>
          <p className="mt-1.5 text-xs text-[#a1a1aa] font-mono">
            Đang phân giải danh sách tập và máy chủ video tốc độ cao
          </p>
        </div>
        )}

        {/* Movie Details Modal */}
        <CinemaDetailModal />

        {/* Video Player Modal */}
        <CinemaVideoPlayer />

        {/* Cinema Minimal Footer */}
        <CinemaFooter />
      </div>
    </div>
  )
}

export const CinemaStreamHub: React.FC<CinemaStreamHubProps> = ({ onBackToPortfolio }) => {
  return (
    <CinemaProvider>
      <CinemaMainContent onBackToPortfolio={onBackToPortfolio} />
    </CinemaProvider>
  )
}
