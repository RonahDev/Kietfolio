import { ArrowUpRight, BookOpen, Film, Music2, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { MangaSeries } from '@/features/entertainment/services/comicApiService'
import type { MusicTrack } from '@/features/music/types/music'
import './limitedDrop.css'

interface LimitedDropSectionProps {
  onOpenCinema: () => void
  onOpenMusic: (trackId: string) => void
  onOpenReading: (seriesId: string) => void
}

export function LimitedDropSection({ onOpenCinema, onOpenMusic, onOpenReading }: LimitedDropSectionProps) {
  const [featuredTrack, setFeaturedTrack] = useState<MusicTrack | undefined>()
  const [featuredSeries, setFeaturedSeries] = useState<MangaSeries | undefined>()

  useEffect(() => {
    let cancelled = false

    void Promise.all([
      import('@/features/music/data/musicCatalog'),
      import('@/features/entertainment/data/comicCatalog'),
    ]).then(([music, comics]) => {
      if (cancelled) return
      setFeaturedTrack(music.CURATED_TRACKS.find((track) => track.id === 'curated_nocturne_eb'))
      setFeaturedSeries(comics.MANGA_CATALOG.find((series) => series.id === 'solo-leveling'))
    }).catch(() => undefined)

    return () => { cancelled = true }
  }, [])

  if (!featuredTrack || !featuredSeries) return null

  return (
    <section className="limited-drop portfolio-container" id="limited-drop" aria-labelledby="limited-drop-title">
      <div className="limited-drop-shell">
        <header className="limited-drop-heading">
          <div className="limited-drop-heading-copy">
            <span className="limited-drop-kicker"><Sparkles size={13} aria-hidden="true" /> KIỆT'S LIMITED DROP · 001</span>
            <h2 id="limited-drop-title">Một khoảng nghỉ sau ca trực.</h2>
            <p>Ba lựa chọn nhỏ cho một buổi tối chậm lại: mở rạp, nghe piano, rồi bước vào một thế giới khác.</p>
          </div>
          <div className="limited-drop-edition" aria-label="Ba lựa chọn được tuyển chọn">
            <span>EDITION</span>
            <strong>01</strong>
            <small>3 PICKS · 1 MOOD</small>
          </div>
        </header>

        <div className="limited-drop-grid">
          <article className="limited-drop-card limited-drop-cinema">
            <div className="limited-drop-art limited-drop-cinema-art" aria-hidden="true">
              <span className="limited-drop-art-label">CINEMA · AFTER HOURS</span>
              <div className="limited-drop-curtain-mark"><Film size={35} strokeWidth={1.35} /></div>
              <span className="limited-drop-art-caption">THE NIGHT SCREEN</span>
            </div>
            <div className="limited-drop-card-copy">
              <span className="limited-drop-type"><Film size={13} aria-hidden="true" /> PHÒNG CHIẾU</span>
              <h3>Chọn câu chuyện tối nay</h3>
              <p>Mở CinemaStream và khám phá danh mục phim đang được cập nhật.</p>
              <button type="button" onClick={onOpenCinema} className="limited-drop-action">
                Khám phá phim <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </article>

          <article className="limited-drop-card limited-drop-music">
            <div className="limited-drop-art limited-drop-music-art">
              <img src={featuredTrack.artworkUrl} alt="" loading="lazy" decoding="async" />
              <span className="limited-drop-art-label">MUSIC · PIANO SELECTION</span>
              <span className="limited-drop-soundwave" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
            </div>
            <div className="limited-drop-card-copy">
              <span className="limited-drop-type"><Music2 size={13} aria-hidden="true" /> NHÀ HÁT NHẠC</span>
              <h3>{featuredTrack.title}</h3>
              <p>{featuredTrack.artist} · một đoạn piano ngắn để hạ nhịp.</p>
              <button type="button" onClick={() => onOpenMusic(featuredTrack.id)} className="limited-drop-action">
                Nghe lựa chọn này <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </article>

          <article className="limited-drop-card limited-drop-reading">
            <div className="limited-drop-art limited-drop-reading-art">
              <img src={featuredSeries.coverUrl} alt="" loading="lazy" decoding="async" />
              <span className="limited-drop-art-label">READING · ONE MORE CHAPTER</span>
              <span className="limited-drop-reading-glow" aria-hidden="true" />
            </div>
            <div className="limited-drop-card-copy">
              <span className="limited-drop-type"><BookOpen size={13} aria-hidden="true" /> THƯ VIỆN TRUYỆN</span>
              <h3>{featuredSeries.title}</h3>
              <p>{featuredSeries.author} · tiếp tục hành trình từ thư viện truyện.</p>
              <button type="button" onClick={() => onOpenReading(featuredSeries.id)} className="limited-drop-action">
                Mở thư viện truyện <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>

        <footer className="limited-drop-footer">
          <span><i aria-hidden="true" /> MỘT TUYỂN CHỌN NHỎ, DÀNH CHO BUỔI TỐI CHẬM LẠI</span>
          <span>DROP 001 · CURATED BY KIỆT</span>
        </footer>
      </div>
    </section>
  )
}
