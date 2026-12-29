import React, { useState, useEffect } from 'react'
import { useCinema } from '../hooks/useCinema'
import {
  Play,
  Info,
  Plus,
  Check,
  Star,
  Sparkles,
  Volume2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { getOptimizedImageUrl, generateSvgBackdrop } from '../utils/imageFallbacks'
import { getGenreLabel } from '../utils/genreUtils'

export const CinemaHero: React.FC = () => {
  const { movies, openMovieDetail, playMovie, toggleWatchlist, isInWatchlist } = useCinema()

  // Featured movies for hero slider
  const featuredMovies = movies.filter((m) => m.isFeaturedHero || m.isTrending)
  const [activeIndex, setActiveIndex] = useState(0)

  const activeMovie = featuredMovies[activeIndex] || featuredMovies[0]

  // Auto-cycle hero every 9 seconds
  useEffect(() => {
    if (featuredMovies.length <= 1) return
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredMovies.length)
    }, 9000)
    return () => clearInterval(timer)
  }, [featuredMovies.length])

  const initialBackdrop = activeMovie
    ? getOptimizedImageUrl(activeMovie.backdropUrl, 'backdrop', activeMovie.genres, activeMovie.franchise, activeMovie.title)
    : ''

  const [currentBackdrop, setCurrentBackdrop] = useState(initialBackdrop)
  const [isBackdropLoaded, setIsBackdropLoaded] = useState(false)
  const [hasBackdropError, setHasBackdropError] = useState(false)

  // Keep activeIndex within valid slider bounds when catalog length changes
  useEffect(() => {
    if (featuredMovies.length > 0 && activeIndex >= featuredMovies.length) {
      setActiveIndex(0)
    }
  }, [featuredMovies.length, activeIndex])

  useEffect(() => {
    if (initialBackdrop && initialBackdrop !== currentBackdrop) {
      setCurrentBackdrop(initialBackdrop)
      setIsBackdropLoaded(false)
      setHasBackdropError(false)
    }
  }, [initialBackdrop, currentBackdrop])

  const handleHeroBackdropError = () => {
    if (!activeMovie) return
    const fallback = generateSvgBackdrop(activeMovie.title, activeMovie.tagline || '4K ULTRA HD THEATER')
    if (currentBackdrop !== fallback) {
      setCurrentBackdrop(fallback)
    } else {
      setHasBackdropError(true)
    }
  }

  if (!activeMovie) return null

  const isSaved = isInWatchlist(activeMovie.id)

  const hasTrailer = Boolean(
    activeMovie.youtubeKey ||
    (activeMovie.trailerUrl &&
      (activeMovie.trailerUrl.includes('watch?v=') ||
        activeMovie.trailerUrl.includes('youtu.be/') ||
        activeMovie.trailerUrl.includes('embed/')))
  )

  return (
    <section className="cinema-hero relative w-full min-h-[82vh] sm:min-h-[88vh] lg:min-h-[92vh] flex flex-col justify-end pb-16 sm:pb-20 pt-28 sm:pt-36 lg:pt-40 select-none overflow-hidden">
      {/* Cinematic Animated Backdrop Artwork with Resilient Gradient Aura */}
      <div className="absolute inset-0 z-0 bg-[#050817] overflow-hidden">
        {/* Ambient Cinema Aura (glows behind backdrop image even before loading) */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#8b5cff]/35 via-[#171f45] to-[#050817]" />

        {!hasBackdropError && currentBackdrop && (
          <img
            key={activeMovie.id + currentBackdrop}
            src={currentBackdrop}
            referrerPolicy="no-referrer"
            onLoad={() => setIsBackdropLoaded(true)}
            onError={handleHeroBackdropError}
            alt={activeMovie.title}
            className={`relative z-0 w-full h-full object-cover object-center scale-105 animate-[kenburns_24s_ease-out_infinite_alternate] will-change-transform transform-gpu transition-opacity duration-700 ${
              isBackdropLoaded || currentBackdrop.startsWith('data:') ? 'opacity-95' : 'opacity-70'
            }`}
          />
        )}

        {/* Targeted Cinematic Vignette Overlays - Leaves artwork vibrant on right and center */}
        <div className="absolute inset-y-0 left-0 w-full sm:w-3/4 md:w-3/5 lg:w-1/2 z-[2] bg-gradient-to-r from-[#050817]/95 via-[#050817]/70 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-40 sm:h-52 z-[2] bg-gradient-to-t from-[#050817] via-[#050817]/80 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-28 sm:h-36 z-[2] bg-gradient-to-b from-[#050817]/90 via-[#050817]/40 to-transparent pointer-events-none" />
      </div>

      {/* Hero Content Container with Responsive Spacing */}
      <div className="mt-auto relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="cinema-hero-content max-w-2xl sm:max-w-3xl lg:max-w-4xl space-y-3 sm:space-y-4 animate-in fade-in slide-in-from-bottom-6 duration-700">
          {/* Metadata Badges Bar */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-xs bg-[#8b5cff] text-white font-bold tracking-wider uppercase text-[10px] shadow-[0_0_12px_rgba(139,92,255,0.5)]">
              <Sparkles className="w-3 h-3 text-[#c4a7ff]" />
              {activeMovie.isTheatrical ? 'CHIẾU RẠP PREMIERE' : 'ĐỘC QUYỀN PREMIERE'}
            </span>

            <span className="flex items-center gap-1 px-2 py-0.5 rounded-xs bg-black/60 border border-[#c4a7ff]/50 text-[#c4a7ff] font-bold text-[11px]">
              <Star className="w-3 h-3 fill-[#c4a7ff]" />
              {activeMovie.rating}
            </span>

            <span className="px-2 py-0.5 rounded-xs bg-[#171f45]/80 text-[#f5f5f5] text-[11px] font-bold">
              {activeMovie.quality}
            </span>

            <span className="px-1.5 py-0.5 rounded-xs border border-[#a1a1aa]/40 text-[#a1a1aa] text-[10px]">
              {activeMovie.maturityRating}
            </span>

            <span className="text-[#a1a1aa] text-xs font-mono">{activeMovie.duration}</span>

            <span className="flex items-center gap-1 text-[#c4a7ff] text-xs font-mono">
              <Volume2 className="w-3.5 h-3.5" />
              {activeMovie.audio}
            </span>
          </div>

          {/* Blockbuster Title with Fluid Typography & Safe Line Wrapping */}
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black font-['Plus_Jakarta_Sans',sans-serif] text-[#f5f5f5] leading-[1.12] tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.95)] max-w-4xl break-words">
            {activeMovie.title}
          </h1>

          {/* Tagline / Subtitle */}
          {activeMovie.tagline && (
            <p className="text-sm sm:text-base font-mono italic text-[#c4a7ff] drop-shadow-sm line-clamp-2">
              "{activeMovie.tagline}"
            </p>
          )}

          {/* Synopsis */}
          <p className="text-xs sm:text-sm md:text-base text-[#a1a1aa] line-clamp-2 sm:line-clamp-3 leading-relaxed font-sans max-w-2xl">
            {activeMovie.synopsis}
          </p>

          {/* Genre Badges */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {activeMovie.genres.slice(0, 4).map((g, idx) => (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded-xs bg-[#101735]/90 border border-[#c4a7ff]/30 text-[10px] sm:text-[11px] font-mono text-[#f5d061] font-medium shadow-xs"
              >
                {getGenreLabel(g)}
              </span>
            ))}
          </div>

          {/* CTA Buttons Row - Responsive Layout */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={() => playMovie(activeMovie)}
              className="flex min-h-11 items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full bg-gradient-to-r from-[#8b5cff] to-[#4b3ba8] text-white font-mono font-bold text-xs sm:text-sm hover:from-[#7346dd] hover:to-[#8c152a] hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(139,92,255,0.6)] transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>XEM NGAY</span>
            </button>

            {hasTrailer && (
              <button
                type="button"
                onClick={() => playMovie(activeMovie, { isTrailer: true })}
                className="flex min-h-11 items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#171f45]/90 border border-[#c4a7ff]/60 text-[#c4a7ff] hover:text-white hover:bg-[#252a36] hover:border-[#c4a7ff] font-mono font-bold text-xs sm:text-sm backdrop-blur-md transition-all cursor-pointer shadow-[0_0_15px_rgba(196,167,255,0.2)] active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-[#c4a7ff]" />
                <span className="hidden xs:inline">XEM TRAILER TRONG WEB</span>
                <span className="xs:hidden">TRAILER</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openMovieDetail(activeMovie)}
              className="flex min-h-11 items-center justify-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#171f45]/80 border border-[#2d3139] text-[#f5f5f5] font-mono font-bold text-xs sm:text-sm backdrop-blur-md hover:bg-[#252a36] hover:border-[#a1a1aa] transition-all cursor-pointer active:scale-95"
            >
              <Info className="w-4 h-4 text-[#a1a1aa]" />
              <span>CHI TIẾT</span>
            </button>

            <button
              type="button"
              onClick={() => toggleWatchlist(activeMovie.id)}
              className={`flex min-h-11 min-w-11 items-center justify-center p-2.5 sm:p-3 rounded-full border transition-all cursor-pointer active:scale-95 ${
                isSaved
                  ? 'bg-[#c4a7ff]/20 border-[#c4a7ff] text-[#c4a7ff]'
                  : 'bg-[#171f45]/80 border-[#2d3139] text-[#f5f5f5] hover:border-[#c4a7ff]'
              }`}
              title={isSaved ? 'Đã thêm vào danh sách' : 'Thêm vào danh sách của tôi'}
            >
              {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Hero Carousel Navigation Dots & Controls */}
      <div className="absolute bottom-6 right-6 sm:right-12 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={() =>
            setActiveIndex(
              (prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length
            )
          }
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/60 border border-[#171f45] text-[#a1a1aa] hover:text-white transition-colors cursor-pointer"
          aria-label="Previous movie"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5">
          {featuredMovies.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'w-7 bg-[#8b5cff] shadow-[0_0_8px_rgba(139,92,255,0.8)]'
                  : 'w-2 bg-[#171f45] hover:bg-[#a1a1aa]'
              }`}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>

        <span className="sm:hidden min-w-12 text-center font-mono text-[10px] tracking-widest text-[#a1a1aa]" aria-live="polite">
          {String(activeIndex + 1).padStart(2, '0')} / {String(featuredMovies.length).padStart(2, '0')}
        </span>

        <button
          type="button"
          onClick={() => setActiveIndex((prev) => (prev + 1) % featuredMovies.length)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/60 border border-[#171f45] text-[#a1a1aa] hover:text-white transition-colors cursor-pointer"
          aria-label="Next movie"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  )
}
