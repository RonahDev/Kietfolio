import { useContext, useEffect, useState } from 'react'
import { ArrowUpRight, BookOpen, Clock3, Film, Music2, Play } from 'lucide-react'
import { musicIndexedDb } from '@/features/music/services/musicIndexedDb'
import { readingProgressApi } from '@/features/entertainment/services/readingProgressApi'
import { listCinemaResumeRecords, saveCinemaResumeRecord, type CinemaResumeRecord } from '@/services/continueExperienceStorage'
import { cinemaPersonalApi } from '@/features/cinema/services/cinemaPersonalApi'
import { AuthContext } from '@/features/auth/context/authTypes'
import type { MusicTrack } from '@/features/music/types/music'
import type { MangaSeries } from '@/features/entertainment/services/comicApiService'

type ResumeCardData =
  | { kind: 'cinema'; title: string; subtitle: string; image: string; progress: number; movieId: string }
  | { kind: 'music'; title: string; subtitle: string; image: string; progress?: never; trackId: string }
  | { kind: 'reading'; title: string; subtitle: string; image: string; progress?: never; seriesId: string }
  | { kind: 'empty'; title: string; subtitle: string; image?: never; progress?: never }

interface ContinueExperienceSectionProps {
  onContinueCinema: (movieId: string) => void
  onContinueMusic: (trackId: string) => void
  onContinueReading: (seriesId: string) => void
  onExploreCinema: () => void
  onExploreMusic: () => void
  onExploreReading: () => void
}

const emptyCards: ResumeCardData[] = [
  { kind: 'empty', title: 'Rạp chiếu phim', subtitle: 'Chọn một bộ phim để bắt đầu xem.' },
  { kind: 'empty', title: 'Nhà hát nhạc', subtitle: 'Khám phá bài hát và playlist của bạn.' },
  { kind: 'empty', title: 'Thư viện truyện', subtitle: 'Mở truyện để lưu tiến độ đọc.' },
]

function getMovieCard(record: CinemaResumeRecord): ResumeCardData {
  return {
    kind: 'cinema',
    title: record.title,
    subtitle: `Đã xem ${Math.round(record.currentTime / 60)} phút`,
    image: record.backdropUrl || record.posterUrl,
    progress: Math.min(100, Math.max(0, (record.currentTime / record.duration) * 100)),
    movieId: record.movieId,
  }
}

async function getLatestMovieResume(accountId?: string): Promise<CinemaResumeRecord | undefined> {
  const localRecords = listCinemaResumeRecords(accountId)
  if (!accountId || !cinemaPersonalApi.hasToken()) return localRecords[0]

  try {
    const serverRecords = await cinemaPersonalApi.listProgress()
    for (const item of [...serverRecords].reverse()) {
      if (item.completed || item.progressSeconds < 5 || item.durationSeconds <= 0) continue
      saveCinemaResumeRecord({
        movieId: item.slug,
        slug: item.slug,
        title: item.title,
        posterUrl: item.posterUrl,
        backdropUrl: item.backdropUrl,
        currentTime: item.progressSeconds,
        duration: item.durationSeconds,
        ...(item.episodeIndex == null ? {} : { episodeIndex: item.episodeIndex }),
        updatedAt: Date.parse(item.lastWatchedAt) || Date.now(),
      }, accountId)
    }
  } catch {
    // Keep the device's local resume shelf usable while the API is unavailable.
  }

  return listCinemaResumeRecords(accountId)[0]
}

async function getLatestTrack(): Promise<ResumeCardData | null> {
  const history = await musicIndexedDb.getHistory()
  const latest = history[0]
  if (!latest) return null

  const [importedTracks, apiTracks, catalog] = await Promise.all([
    musicIndexedDb.getAllImportedTracks(),
    musicIndexedDb.getAllApiTracks(),
    import('@/features/music/data/musicCatalog'),
  ])
  const tracks: MusicTrack[] = [...importedTracks, ...catalog.CURATED_TRACKS, ...apiTracks]
  const track = tracks.find((item) => item.id === latest.trackId)
  if (!track) return null

  return {
    kind: 'music',
    title: track.title,
    subtitle: `${track.artist}${track.album ? ` · ${track.album}` : ''}`,
    image: track.artworkUrl,
    trackId: track.id,
  }
}

async function getLatestReading(): Promise<ResumeCardData | null> {
  const progress = await readingProgressApi.list()
  const latest = [...progress].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0]
  if (!latest) return null

  const catalog = await import('@/features/entertainment/data/comicCatalog')
  let series: MangaSeries | undefined = catalog.MANGA_CATALOG.find((item) => item.id === latest.storyKey)
  if (!series && latest.provider === 'anilist') {
    const id = Number(latest.storyKey.replace(/^anilist-/, ''))
    if (Number.isSafeInteger(id) && id > 0) {
      const service = await import('@/features/entertainment/services/comicApiService')
      series = await service.fetchComicByAniListId(id) ?? undefined
    }
  }
  if (!series) {
    return {
      kind: 'reading',
      title: 'Truyện bạn đang đọc',
      subtitle: `Tiến độ trang ${latest.position + 1}`,
      image: '',
      seriesId: latest.storyKey,
    }
  }

  return {
    kind: 'reading',
    title: series.title,
    subtitle: `Đang đọc trang ${latest.position + 1}`,
    image: series.coverUrl,
    seriesId: series.id,
  }
}

export function ContinueExperienceSection({
  onContinueCinema,
  onContinueMusic,
  onContinueReading,
  onExploreCinema,
  onExploreMusic,
  onExploreReading,
}: ContinueExperienceSectionProps) {
  const auth = useContext(AuthContext)
  const accountId = auth?.user?.uid
  const [cards, setCards] = useState<ResumeCardData[] | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      const [movieResult, trackResult, readingResult] = await Promise.allSettled([
        getLatestMovieResume(accountId),
        getLatestTrack(),
        getLatestReading(),
      ])
      if (!active) return

      const latestMovie = movieResult.status === 'fulfilled' ? movieResult.value : listCinemaResumeRecords(accountId)[0]
      const latestTrack = trackResult.status === 'fulfilled' ? trackResult.value : null
      const latestReading = readingResult.status === 'fulfilled' ? readingResult.value : null
      setCards([
        latestMovie ? getMovieCard(latestMovie) : emptyCards[0],
        latestTrack ?? emptyCards[1],
        latestReading ?? emptyCards[2],
      ])
    }
    void load().catch(() => {
      if (active) setCards(emptyCards)
    })
    return () => { active = false }
  }, [accountId])

  const actions = [onExploreCinema, onExploreMusic, onExploreReading]
  const icons = [Film, Music2, BookOpen]
  const selectedCards = cards ?? emptyCards

  return (
    <section className="portfolio-section portfolio-container continue-experience" aria-labelledby="continue-experience-title">
      <div className="continue-experience-heading">
        <div className="portfolio-section-heading">
          <span className="continue-experience-icon" aria-hidden="true"><Clock3 size={18} /></span>
          <div>
            <h2 id="continue-experience-title">Tiếp tục trải nghiệm</h2>
            <p className="portfolio-section-caption">Quay lại phim, âm nhạc hoặc truyện bạn đã xem gần đây.</p>
          </div>
        </div>
        <span className="continue-experience-live"><i /> ĐỒNG BỘ HOẠT ĐỘNG</span>
      </div>

      <div className="continue-experience-grid">
        {selectedCards.map((card, index) => {
          const Icon = card.kind === 'empty' ? icons[index] ?? Play : card.kind === 'cinema' ? Film : card.kind === 'music' ? Music2 : BookOpen
          const isEmpty = card.kind === 'empty' || (card.kind === 'reading' && !card.image)
          const action = card.kind === 'cinema'
            ? () => onContinueCinema(card.movieId)
            : card.kind === 'music'
              ? () => onContinueMusic(card.trackId)
              : card.kind === 'reading'
                ? () => onContinueReading(card.seriesId)
                : actions[index] ?? onExploreCinema
          const actionLabel = card.kind === 'cinema'
            ? 'Tiếp tục xem'
            : card.kind === 'music'
              ? 'Mở nhạc gần đây'
              : card.kind === 'reading'
                ? 'Tiếp tục đọc'
                : 'Khám phá ngay'

          return (
            <article className={`continue-experience-card${isEmpty ? ' is-empty' : ''}`} key={`${card.kind}-${card.title}`}>
              <div className="continue-experience-artwork">
                {card.kind !== 'empty' && card.image ? <img src={card.image} alt="" loading="lazy" decoding="async" /> : null}
                <span className="continue-experience-artwork-icon"><Icon size={20} aria-hidden="true" /></span>
                {card.kind === 'cinema' && <span className="continue-experience-progress-label">{Math.round(card.progress)}%</span>}
              </div>
              <div className="continue-experience-card-body">
                <span className="continue-experience-type">{card.kind === 'empty' ? ['CINEMA', 'MUSIC', 'READING'][index] : card.kind.toUpperCase()}</span>
                <h3>{card.title}</h3>
                <p>{card.subtitle}</p>
                {card.kind === 'cinema' && <div className="continue-experience-progress" aria-label={`Đã xem ${Math.round(card.progress)} phần trăm`}><span style={{ width: `${card.progress}%` }} /></div>}
                <button type="button" className="continue-experience-action" onClick={action}>
                  <Play size={14} fill="currentColor" aria-hidden="true" /> {actionLabel} <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
