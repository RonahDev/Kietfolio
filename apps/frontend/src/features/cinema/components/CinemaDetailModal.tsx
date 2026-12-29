import React, { useEffect } from 'react'
import { useCinema } from '../hooks/useCinema'
import {
  X,
  Play,
  Plus,
  Check,
  Star,
  Volume2,
  ShieldCheck,
  ExternalLink,
  Sparkles,
} from 'lucide-react'
import {
  handleImageFallback,
  getOptimizedImageUrl,
} from '../utils/imageFallbacks'
import { getGenreLabel } from '../utils/genreUtils'

export const CinemaDetailModal: React.FC = () => {
  const { activeMovie, closeMovieDetail, playMovie, toggleWatchlist, isInWatchlist, movies } =
    useCinema()

  // ESC key to close modal
  useEffect(() => {
    if (!activeMovie) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMovieDetail()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeMovie, closeMovieDetail])

  if (!activeMovie) return null

  const isSaved = isInWatchlist(activeMovie.id)

  const hasTrailer = Boolean(
    activeMovie.youtubeKey ||
      (activeMovie.trailerUrl &&
        (activeMovie.trailerUrl.includes('watch?v=') ||
          activeMovie.trailerUrl.includes('youtu.be/') ||
          activeMovie.trailerUrl.includes('embed/')))
  )

  // Find similar movies matching franchise or shared genres first
  const similarMovies = activeMovie.similarMovieIds
    ? movies.filter((m) => activeMovie.similarMovieIds?.includes(m.id))
    : movies
        .filter((m) => m.id !== activeMovie.id)
        .sort((a, b) => {
          const aScore =
            (activeMovie.franchise && a.franchise === activeMovie.franchise ? 10 : 0) +
            a.genres.filter((g) => activeMovie.genres.includes(g)).length
          const bScore =
            (activeMovie.franchise && b.franchise === activeMovie.franchise ? 10 : 0) +
            b.genres.filter((g) => activeMovie.genres.includes(g)).length
          return bScore - aScore
        })
        .slice(0, 3)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movie-detail-title"
    >
      <div className="relative w-full max-w-4xl rounded-sm bg-[#0b102b] border border-[#171f45] shadow-[0_0_60px_rgba(0,0,0,0.9),0_0_30px_rgba(139,92,255,0.25)] overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Close Button */}
        <button
          type="button"
          onClick={closeMovieDetail}
          className="absolute top-4 right-4 z-30 p-2 rounded-full bg-black/70 border border-[#171f45] text-[#a1a1aa] hover:text-white hover:bg-[#8b5cff] transition-all cursor-pointer"
          aria-label="Đóng chi tiết phim"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Header Banner with Backdrop Image */}
        <div className="relative h-64 sm:h-80 w-full overflow-hidden flex-none bg-[#0b102b]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#8b5cff]/25 via-[#101735] to-[#0b102b]" />
          <img
            src={getOptimizedImageUrl(activeMovie.backdropUrl, 'backdrop', activeMovie.genres, activeMovie.franchise, activeMovie.title)}
            alt={activeMovie.title}
            referrerPolicy="no-referrer"
            onError={(e) => handleImageFallback(e, activeMovie, 'backdrop')}
            className="relative z-0 w-full h-full object-cover object-center"
          />
          {/* Overlays */}
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0b102b] via-[#0b102b]/50 to-transparent pointer-events-none" />
          <div className="absolute inset-0 z-[2] bg-gradient-to-r from-[#0b102b]/90 via-transparent to-transparent pointer-events-none" />

          {/* Quick Play Action Floating on Backdrop */}
          <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="px-2 py-0.5 rounded-xs bg-[#8b5cff] text-white font-bold text-[10px]">
                  {activeMovie.isAnimeTheatrical
                    ? 'ANIME CHIẾU RẠP'
                    : activeMovie.isTheatrical
                    ? 'CHIẾU RẠP'
                    : activeMovie.streamSource === 'kkphim'
                    ? 'KKPHIM HLS'
                    : activeMovie.quality}
                </span>
                {activeMovie.franchise && (
                  <span className="px-2 py-0.5 rounded-xs bg-[#c4a7ff]/20 border border-[#c4a7ff]/40 text-[#c4a7ff] font-bold text-[10px] uppercase flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    {activeMovie.franchise}
                  </span>
                )}
                <span className="flex items-center gap-1 text-[#c4a7ff] font-bold">
                  <Star className="w-3.5 h-3.5 fill-[#c4a7ff]" />
                  {activeMovie.rating}
                </span>
                <span className="text-[#a1a1aa]">{activeMovie.year}</span>
                <span className="text-[#a1a1aa]">{activeMovie.duration}</span>
              </div>

              <h2
                id="movie-detail-title"
                className="text-2xl sm:text-4xl font-black font-['Plus_Jakarta_Sans',sans-serif] text-white leading-tight drop-shadow-lg"
              >
                {activeMovie.title}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  closeMovieDetail()
                  playMovie(activeMovie)
                }}
                className="flex min-h-11 items-center gap-2 px-6 py-2.5 rounded-full bg-[#8b5cff] hover:bg-[#7346dd] text-white font-mono font-bold text-xs sm:text-sm shadow-[0_0_20px_rgba(139,92,255,0.6)] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>PHÁT NGAY</span>
              </button>

              {hasTrailer && (
                <button
                  type="button"
                  onClick={() => {
                    closeMovieDetail()
                    playMovie(activeMovie, { isTrailer: true })
                  }}
                  className="flex min-h-11 items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-full bg-[#171f45] hover:bg-[#252a36] border border-[#c4a7ff]/40 text-[#c4a7ff] font-mono text-xs transition-colors cursor-pointer"
                  title="Xem trailer 4K trực tiếp trên web"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#c4a7ff]" />
                  <span className="hidden xs:inline">XEM TRAILER TRÊN WEB</span>
                  <span className="xs:hidden">TRAILER</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => toggleWatchlist(activeMovie.id)}
                className={`flex min-h-11 min-w-11 items-center justify-center p-2.5 rounded-full border transition-all cursor-pointer ${
                  isSaved
                    ? 'bg-[#c4a7ff]/20 border-[#c4a7ff] text-[#c4a7ff]'
                    : 'bg-[#171f45] border-[#2d3139] text-white hover:border-[#c4a7ff]'
                }`}
                title={isSaved ? 'Đã lưu vào danh sách' : 'Lưu vào danh sách'}
              >
                {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body Information */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Synopsis & Tagline */}
          <div className="space-y-2">
            <p className="text-sm font-mono italic text-[#c4a7ff]">"{activeMovie.tagline}"</p>
            <p className="text-sm text-[#cbd5e1] leading-relaxed font-sans">
              {activeMovie.synopsis}
            </p>
          </div>

          {/* Genre Badges */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-mono text-[#a1a1aa] mr-1">Thể loại:</span>
            {activeMovie.genres.map((g, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-xs bg-[#171f45] border border-[#c4a7ff]/30 text-xs font-mono text-[#f5d061] font-medium"
              >
                {getGenreLabel(g)}
              </span>
            ))}
          </div>

          {/* Technical Specifications Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-sm bg-[#101735] border border-[#171f45] text-xs font-mono">
            <div>
              <span className="text-[#a1a1aa] block text-[10px] uppercase">Đạo Diễn</span>
              <span className="text-[#f5f5f5] font-semibold">{activeMovie.director}</span>
            </div>
            <div>
              <span className="text-[#a1a1aa] block text-[10px] uppercase">Âm Thanh</span>
              <span className="text-[#c4a7ff] font-semibold flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5" />
                {activeMovie.audio}
              </span>
            </div>
            <div>
              <span className="text-[#a1a1aa] block text-[10px] uppercase">Độ Phân Giải</span>
              <span className="text-[#f5f5f5] font-semibold">{activeMovie.quality}</span>
            </div>
            <div>
              <span className="text-[#a1a1aa] block text-[10px] uppercase">Phân Loại Tuổi</span>
              <span className="text-rose-400 font-semibold">{activeMovie.maturityRating}</span>
            </div>
          </div>

          {/* Official Watch Providers Section (Bản quyền chính thống) */}
          {activeMovie.watchProviders && activeMovie.watchProviders.length > 0 && (
            <div className="p-4 rounded-sm bg-[#101735] border border-[#c4a7ff]/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-[#c4a7ff] flex items-center gap-1.5 uppercase">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Nền Tảng Phát Bản Quyền Hợp Pháp
                </span>
                <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                  100% BẢN QUYỀN SẠCH
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {activeMovie.watchProviders.map((wp) => (
                  <a
                    key={wp.providerId}
                    href={wp.streamUrl || 'https://www.netflix.com/vn/'}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-[#171f45] hover:bg-[#26305a] border border-[#2d3139] hover:border-[#c4a7ff] transition-all group"
                  >
                    <img
                      src={wp.logoPath}
                      alt={wp.providerName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-xs object-cover"
                    />
                    <span className="text-xs text-white font-medium group-hover:text-[#c4a7ff]">
                      {wp.providerName}
                    </span>
                    <ExternalLink className="w-3 h-3 text-[#71717a] group-hover:text-white" />
                  </a>
                ))}
              </div>
              {activeMovie.officialDistributor && (
                <p className="text-[11px] font-mono text-[#71717a] pt-1">
                  Đơn vị phát hành rạp: <span className="text-[#a1a1aa] font-semibold">{activeMovie.officialDistributor}</span>
                </p>
              )}
            </div>
          )}

          {/* Cast & Crew Section */}
          <div className="space-y-3">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[#a1a1aa] font-bold">
              Diễn Viên & Vai Diễn
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {activeMovie.cast.map((actor, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-sm bg-[#101735] border border-[#171f45] flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-full bg-[#171f45] border border-[#c4a7ff]/40 flex items-center justify-center text-[#c4a7ff] text-xs font-mono font-bold">
                    {actor.name.charAt(0)}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#f5f5f5] block">{actor.name}</span>
                    <span className="text-[11px] font-mono text-[#a1a1aa]">{actor.role}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Similar Recommended Movies */}
          {similarMovies.length > 0 && (
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-mono uppercase tracking-wider text-[#a1a1aa] font-bold">
                Phim Tương Tự Có Thể Bạn Thích
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {similarMovies.map((similar) => (
                  <div
                    key={similar.id}
                    onClick={() => {
                      closeMovieDetail()
                      playMovie(similar)
                    }}
                    className="group p-2.5 rounded-sm bg-[#101735] border border-[#171f45] hover:border-[#8b5cff] transition-all cursor-pointer flex gap-3"
                  >
                    <img
                      src={getOptimizedImageUrl(similar.posterUrl, 'poster', similar.genres, similar.franchise)}
                      alt={similar.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImageFallback(e, similar, 'poster')}
                      className="w-14 h-20 object-cover rounded-xs"
                    />
                    <div className="flex-1 space-y-1">
                      <span className="text-xs font-bold text-[#f5f5f5] line-clamp-1 group-hover:text-[#c4a7ff] transition-colors">
                        {similar.title}
                      </span>
                      <div className="flex items-center gap-1 text-[10px] font-mono text-[#a1a1aa]">
                        <Star className="w-3 h-3 fill-[#c4a7ff] text-[#c4a7ff]" />
                        <span>{similar.rating}</span>
                        <span>•</span>
                        <span>{similar.year}</span>
                      </div>
                      <p className="text-[10px] text-[#a1a1aa] line-clamp-2">{similar.synopsis}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
