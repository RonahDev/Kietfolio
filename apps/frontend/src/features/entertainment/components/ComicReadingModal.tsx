import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  X,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Bookmark,
  Share2,
  Sparkles,
  Check,
  Search,
  RefreshCw,
} from 'lucide-react'
import { useLanguage } from '@/hooks'
import { MANGA_CATALOG } from '../data/comicCatalog'
import {
  fetchComicByAniListId,
  fetchTrendingComicsApi,
  searchComicsViaApi,
  type MangaSeries,
} from '../services/comicApiService'
import { readingProgressApi } from '../services/readingProgressApi'

export type { MangaSeries } from '../services/comicApiService'

interface ComicReadingModalProps {
  isOpen: boolean
  onClose: () => void
  initialSeriesId?: string
}

export const ComicReadingModal: React.FC<ComicReadingModalProps> = ({
  isOpen,
  onClose,
  initialSeriesId = 'one-piece',
}) => {
  const { language } = useLanguage()
  const [selectedSeriesId, setSelectedSeriesId] = useState(initialSeriesId)
  const [currentPageIndex, setCurrentPageIndex] = useState(0)
  const [zoomLevel, setZoomLevel] = useState<number>(100)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [showCopied, setShowCopied] = useState(false)
  const [apiSeries, setApiSeries] = useState<MangaSeries[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isSyncingComics, setIsSyncingComics] = useState(false)
  const [progressLoadedFor, setProgressLoadedFor] = useState<string | null>(null)

  const mergeComics = useCallback((incoming: MangaSeries[]) => {
    if (incoming.length === 0) return
    setApiSeries((prev) => {
      const merged = new Map<string, MangaSeries>()
      const seenTitles = new Set(MANGA_CATALOG.map((m) => m.title.toLowerCase()))
      for (const item of [...prev, ...incoming]) {
        const key = item.title.toLowerCase()
        if (!seenTitles.has(key) && !merged.has(item.id)) {
          merged.set(item.id, item)
          seenTitles.add(key)
        }
      }
      return Array.from(merged.values())
    })
  }, [])

  const syncComicsFromApi = useCallback(async () => {
    setIsSyncingComics(true)
    try {
      const results = await fetchTrendingComicsApi(16)
      mergeComics(results)
    } finally {
      setIsSyncingComics(false)
    }
  }, [mergeComics])

  const handleComicSearch = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      const clean = searchQuery.trim()
      if (clean.length < 2) return
      setIsSyncingComics(true)
      try {
        const results = await searchComicsViaApi(clean, 10)
        mergeComics(results)
        if (results.length > 0) {
          const matchedCurated = MANGA_CATALOG.find(
            (m) => m.title.toLowerCase().includes(clean.toLowerCase())
          )
          setSelectedSeriesId(matchedCurated?.id || results[0].id)
          setCurrentPageIndex(0)
        }
      } finally {
        setIsSyncingComics(false)
      }
    },
    [mergeComics, searchQuery]
  )

  useEffect(() => {
    const mode =
      typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.MODE : 'production'
    if (mode === 'test' || !isOpen) return
    void syncComicsFromApi()
  }, [isOpen, syncComicsFromApi])

  useEffect(() => {
    if (!isOpen || !initialSeriesId.startsWith('anilist-')) return
    const id = Number(initialSeriesId.slice('anilist-'.length))
    if (!Number.isSafeInteger(id) || id <= 0) return
    let cancelled = false
    void fetchComicByAniListId(id).then((series) => {
      if (cancelled || !series) return
      mergeComics([series])
      setSelectedSeriesId(series.id)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [initialSeriesId, isOpen, mergeComics])

  const combinedCatalog = useMemo(() => [...MANGA_CATALOG, ...apiSeries], [apiSeries])

  const filteredCatalog = useMemo(() => {
    const clean = searchQuery.trim().toLowerCase()
    if (!clean) return combinedCatalog
    const filtered = combinedCatalog.filter(
      (item) =>
        item.title.toLowerCase().includes(clean) ||
        item.originalTitle.toLowerCase().includes(clean) ||
        item.author.toLowerCase().includes(clean) ||
        item.genre.some((g) => g.toLowerCase().includes(clean))
    )
    return filtered.length > 0 ? filtered : combinedCatalog
  }, [combinedCatalog, searchQuery])

  const currentSeries =
    combinedCatalog.find((m) => m.id === selectedSeriesId) || combinedCatalog[0]
  const currentPage = currentSeries.pages[currentPageIndex] || currentSeries.pages[0]

  useEffect(() => {
    if (!isOpen || !localStorage.getItem('kietfolio_auth_jwt_token')) return
    let cancelled = false
    const provider = selectedSeriesId.startsWith('anilist-') ? 'anilist' : 'catalog'
    void readingProgressApi.list().then((items) => {
      if (cancelled) return
      const match = items.find((item) => item.provider === provider && item.storyKey === selectedSeriesId)
      if (match) setCurrentPageIndex(Math.min(Math.max(0, match.position), currentSeries.pages.length - 1))
      setProgressLoadedFor(selectedSeriesId)
    }).catch(() => setProgressLoadedFor(selectedSeriesId))
    return () => { cancelled = true }
  }, [currentSeries.pages.length, isOpen, selectedSeriesId])

  useEffect(() => {
    if (!isOpen || progressLoadedFor !== selectedSeriesId || !localStorage.getItem('kietfolio_auth_jwt_token')) return
    const timer = window.setTimeout(() => {
      const provider = selectedSeriesId.startsWith('anilist-') ? 'anilist' : 'catalog'
      void readingProgressApi.save(provider, selectedSeriesId, currentPageIndex).catch(() => undefined)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [currentPageIndex, isOpen, progressLoadedFor, selectedSeriesId])

  if (!isOpen) return null

  const handleNextPage = () => {
    if (currentPageIndex < currentSeries.pages.length - 1) {
      setCurrentPageIndex((prev) => prev + 1)
    }
  }

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex((prev) => prev - 1)
    }
  }

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href)
      setShowCopied(true)
      setTimeout(() => setShowCopied(false), 2000)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050a14]/90 backdrop-blur-xl p-2 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Đọc Truyện Manga & Comic Lounge"
    >
      <div
        className={`relative w-full ${
          isFullscreen ? 'h-full max-w-none' : 'max-w-6xl max-h-[92vh]'
        } flex flex-col rounded-3xl bg-[#0a1224] border border-[#172847] shadow-2xl overflow-hidden transition-all duration-300 font-mono`}
      >
        {/* Top Header Bar */}
        <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-[#172847] bg-[#0c182e]/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#00d2ff]/15 border border-[#00d2ff]/40 flex items-center justify-center text-[#00d2ff] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#f1f5f9] truncate">
                  {currentSeries.title}
                </h3>
                <span className="px-2 py-0.2 rounded-full bg-[#00d2ff]/20 text-[#00d2ff] text-[10px] font-bold shrink-0 hidden sm:inline">
                  {currentSeries.chapterTitle.split(':')[0]}
                </span>
              </div>
              <p className="text-[11px] text-[#94a3b8] truncate">
                {currentSeries.author} • {currentSeries.chapterTitle}
              </p>
            </div>
          </div>

          {/* Controls: Zoom, Bookmark, Fullscreen, Close */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Zoom Controls */}
            <div className="hidden md:flex items-center gap-1 bg-[#12213d] border border-[#1e345e] rounded-lg px-2 py-1 text-xs text-[#94a3b8]">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(70, z - 15))}
                className="hover:text-white cursor-pointer p-0.5"
                title="Thu nhỏ"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[40px] text-center font-bold text-[#00d2ff]">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(160, z + 15))}
                className="hover:text-white cursor-pointer p-0.5"
                title="Phóng to"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bookmark button */}
            <button
              type="button"
              onClick={() => setIsBookmarked(!isBookmarked)}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                isBookmarked
                  ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                  : 'border-[#172847] bg-[#12213d]/60 text-[#94a3b8] hover:text-[#00d2ff]'
              }`}
              title={isBookmarked ? 'Đã lưu vào danh sách yêu thích' : 'Lưu truyện yêu thích'}
            >
              <Bookmark className="w-4 h-4" />
            </button>

            {/* Share link button */}
            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-xl border border-[#172847] bg-[#12213d]/60 text-[#94a3b8] hover:text-[#00d2ff] transition-all cursor-pointer relative"
              title="Chia sẻ link"
            >
              {showCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 rounded-xl border border-[#172847] bg-[#12213d]/60 text-[#94a3b8] hover:text-white transition-all cursor-pointer hidden sm:flex"
              title={isFullscreen ? 'Thu nhỏ giao diện' : 'Toàn màn hình'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/30 hover:text-white transition-all cursor-pointer ml-1"
              title="Đóng phòng đọc truyện"
              aria-label="Đóng phòng đọc truyện"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Body: Series Switcher Sidebar + Interactive Reader Canvas */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Shelf: Series Selector */}
          <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-[#172847] bg-[#070e1c] p-3 overflow-y-auto shrink-0 flex md:flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-1 py-1 shrink-0">
              <span className="text-[11px] text-[#64748b] uppercase tracking-wider font-bold">
                {language === 'vi'
                  ? `DANH MỤC TRUYỆN HOT (${filteredCatalog.length})`
                  : `FEATURED MANGA (${filteredCatalog.length})`}
              </span>
              <button
                type="button"
                onClick={() => void syncComicsFromApi()}
                disabled={isSyncingComics}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0e1b33] hover:bg-[#172c54] border border-[#172847] text-[10px] text-[#00d2ff] cursor-pointer disabled:opacity-50"
                title={language === 'vi' ? 'Đồng bộ truyện từ AniList API' : 'Sync AniList API'}
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingComics ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{language === 'vi' ? 'API' : 'Sync'}</span>
              </button>
            </div>

            <form onSubmit={handleComicSearch} className="hidden md:flex items-center gap-1.5 px-1 pb-1">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={language === 'vi' ? 'Tìm truyện AniList...' : 'Search AniList manga...'}
                  aria-label="Tìm kiếm truyện tranh"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#0d182d] border border-[#172847] focus:border-[#00d2ff]/60 focus:outline-none text-[11px] text-[#f1f5f9] placeholder:text-[#64748b]"
                />
              </div>
            </form>

            {filteredCatalog.map((series) => {
              const isSelected = series.id === selectedSeriesId
              return (
                <button
                  key={series.id}
                  type="button"
                  onClick={() => {
                    setSelectedSeriesId(series.id)
                    setCurrentPageIndex(0)
                  }}
                  className={`flex items-center gap-2.5 p-2 rounded-xl text-left transition-all cursor-pointer shrink-0 md:shrink md:w-full border ${
                    isSelected
                      ? 'bg-[#00d2ff]/15 border-[#00d2ff]/60 text-[#f1f5f9] shadow-sm'
                      : 'border-transparent hover:bg-[#101b33] text-[#94a3b8] hover:text-[#f1f5f9]'
                  }`}
                >
                  <img
                    src={series.coverUrl}
                    alt={series.title}
                    className="w-10 h-12 rounded-lg object-cover border border-[#172847] shrink-0"
                  />
                  <div className="min-w-0 pr-1">
                    <p className="text-xs font-bold truncate">{series.title}</p>
                    <p className="text-[10px] text-[#64748b] truncate">{series.author}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[9px] text-[#00d2ff] font-bold">★ {series.rating}</span>
                      <span className="text-[9px] text-[#64748b]">• {series.totalChapters} ch</span>
                    </div>
                  </div>
                </button>
              )
            })}
          </aside>

          {/* Right Area: Active Reader Display */}
          <main className="flex-1 flex flex-col min-h-0 bg-[#050a14] overflow-hidden relative">
            {/* Scrollable Reader Canvas */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex flex-col items-center justify-center">
              <div
                className="relative max-w-3xl w-full rounded-2xl overflow-hidden border border-[#172847] shadow-[0_0_40px_rgba(0,0,0,0.85)] bg-[#091122] transition-transform duration-200"
                style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
              >
                {/* Manga Page Image */}
                <div className="relative aspect-[3/4] sm:aspect-[4/3] w-full overflow-hidden bg-[#0c182e] flex items-center justify-center">
                  <img
                    src={currentPage.imageUrl}
                    alt={`Trang ${currentPage.pageNumber}`}
                    className="w-full h-full object-cover select-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050a14]/90 via-transparent to-transparent pointer-events-none" />

                  {/* Narrative Caption */}
                  <div className="absolute bottom-4 inset-x-4 p-3 rounded-xl bg-[#0a1224]/90 border border-[#172847]/80 backdrop-blur-md">
                    <div className="flex items-center gap-2 text-[#00d2ff] text-[11px] font-bold mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{currentSeries.chapterTitle}</span>
                    </div>
                    <p className="text-xs text-[#cbd5e1] leading-relaxed font-sans">
                      {currentPage.caption}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Floating Control Bar */}
            <footer className="px-4 py-3 border-t border-[#172847] bg-[#0c182e]/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
              {/* Prev Page Button */}
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={currentPageIndex === 0}
                className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl border border-[#172847] bg-[#12213d] hover:bg-[#1a2f57] text-[#f1f5f9] text-xs font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Trang Trước</span>
              </button>

              {/* Page Indicator & Direct Selector */}
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#94a3b8]">Trang</span>
                <span className="px-2.5 py-1 rounded-lg bg-[#00d2ff]/20 border border-[#00d2ff]/40 text-[#00d2ff] font-bold">
                  {currentPageIndex + 1} / {currentSeries.pages.length}
                </span>
                <span className="text-[#64748b] hidden sm:inline">
                  ({currentSeries.totalChapters} Chương bản quyền)
                </span>
              </div>

              {/* Next Page Button */}
              <button
                type="button"
                onClick={handleNextPage}
                disabled={currentPageIndex === currentSeries.pages.length - 1}
                className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl border border-[#00d2ff]/50 bg-[#00d2ff]/20 hover:bg-[#00d2ff]/35 text-[#00d2ff] hover:text-white text-xs font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span className="hidden sm:inline">Trang Tiếp</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </footer>
          </main>
        </div>
      </div>
    </div>
  )
}
