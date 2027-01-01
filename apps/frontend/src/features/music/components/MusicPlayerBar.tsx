import React, { useEffect, useState } from 'react'
import {
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { formatMusicTime, useMusicTheater } from '../hooks/useMusicTheater'
import { useMusicI18n } from '../hooks/useMusicI18n'

export const MusicPlayerBar: React.FC<{ introActive?: boolean }> = ({ introActive = false }) => {
  const {
    currentTrack,
    queue,
    allTracks,
    isPlaying,
    isLoadingAudio,
    audioError,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    settings,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    toggleFavorite,
    isFavorite,
  } = useMusicTheater()
  const { language, t } = useMusicI18n()

  const [queueOpen, setQueueOpen] = useState(false)
  const [expandedOpen, setExpandedOpen] = useState(false)

  // Scoped keyboard shortcuts for active player controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && expandedOpen) {
        setExpandedOpen(false)
        return
      }
      if (!currentTrack) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        void togglePlayPause()
      } else if (e.key === 'ArrowRight' && e.altKey) {
        e.preventDefault()
        seekTo(Math.min(duration || 0, currentTime + 5))
      } else if (e.key === 'ArrowLeft' && e.altKey) {
        e.preventDefault()
        seekTo(Math.max(0, currentTime - 5))
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentTime, currentTrack, duration, expandedOpen, seekTo, toggleMute, togglePlayPause])

  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0
  const trackById = new Map(allTracks.map((t) => [t.id, t]))
  const queueTracks = queue
    .map((id) => trackById.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))

  const fav = currentTrack ? isFavorite(currentTrack.id) : false

  return (
    <div
      data-testid="music-player-bar"
      aria-hidden={introActive}
      className="music-player-shell fixed bottom-14 md:bottom-0 inset-x-0 z-30 text-[#F1EDE6]"
    >
      {/* Queue Drawer */}
      {queueOpen && (
        <div className="absolute bottom-full right-4 mb-2 w-80 max-h-80 overflow-y-auto rounded-2xl border border-[#C6A878]/25 bg-[#181716] shadow-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs uppercase tracking-[0.2em] text-[#C6A878] font-semibold">
              {language === 'vi'
                ? `Hàng Đợi Trình Diễn (${queueTracks.length})`
                : `Performance Queue (${queueTracks.length})`}
            </h4>
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              aria-label="Close queue"
              className="p-1 rounded-lg text-[#A49C92] hover:text-[#F1EDE6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {queueTracks.length === 0 ? (
            <p className="text-xs text-[#A49C92]">
              {language === 'vi' ? 'Chưa có bài hát trong hàng đợi.' : 'No tracks queued.'}
            </p>
          ) : (
            <div className="space-y-1.5">
              {queueTracks.map((track) => {
                const active = track.id === currentTrack?.id
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => void playTrack(track)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#321B22] border border-[#C6A878]/30'
                        : 'hover:bg-[#22201E]'
                    }`}
                  >
                    <img
                      src={track.artworkUrl}
                      alt={track.title}
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#F1EDE6] truncate">{track.title}</p>
                      <p className="text-[11px] text-[#A49C92] truncate">{track.artist}</p>
                    </div>
                    <span className="text-[10px] text-[#A49C92] shrink-0">
                      {formatMusicTime(track.duration)}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {audioError && (
        <div
          role="alert"
          className="mb-2 px-3 py-1.5 rounded-lg bg-[#542C35]/70 border border-[#C6A878]/30 text-xs text-[#F1EDE6] flex items-center justify-between"
        >
          <span>{audioError}</span>
        </div>
      )}

      <div className="music-player-desktop max-w-screen-2xl mx-auto flex flex-col lg:flex-row items-center gap-3 lg:gap-6">
        {/* Track Identity & Artwork */}
        <div className="music-player-track w-full lg:w-72 flex items-center gap-3 min-w-0">
          {currentTrack ? (
            <>
              <img
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                className="w-11 h-11 rounded-lg object-cover border border-[#C6A878]/25 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-[#F1EDE6] truncate">
                    {currentTrack.title}
                  </p>
                  {settings.enableVisualizer && isPlaying && (
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-0.5 h-2 bg-[#D6AD73] animate-pulse" />
                      <span className="w-0.5 h-3 bg-[#C6A878] animate-pulse" />
                      <span className="w-0.5 h-1.5 bg-[#D6AD73] animate-pulse" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#A49C92] truncate">
                  {currentTrack.artist} •{' '}
                  {currentTrack.sourceType === 'local'
                    ? currentTrack.format.toUpperCase()
                    : language === 'vi'
                      ? 'Thính Phòng'
                      : 'Concert Hall'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleFavorite(currentTrack.id)}
                aria-label={fav ? 'Remove current track from favorites' : 'Add current track to favorites'}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  fav ? 'text-[#D6AD73]' : 'text-[#A49C92] hover:text-[#F1EDE6]'
                }`}
              >
                <Heart className={`w-4 h-4 ${fav ? 'fill-[#D6AD73]' : ''}`} />
              </button>
            </>
          ) : (
            <p className="text-xs text-[#A49C92]">{t.noTrackSelected}</p>
          )}
        </div>

        {/* Center Transport & Seek Bar */}
        <div className="w-full flex-1 flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={isShuffle}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                isShuffle ? 'text-[#D6AD73] bg-[#321B22]' : 'text-[#A49C92] hover:text-[#F1EDE6]'
              }`}
              title={t.shuffle}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void playPrevious()}
              aria-label="Previous song"
              className="p-1.5 text-[#F1EDE6] hover:text-[#C6A878] transition-colors cursor-pointer"
              title={t.previous}
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              disabled={!currentTrack || isLoadingAudio}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full bg-[#C6A878] hover:bg-[#D6AD73] text-[#101010] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              title={isPlaying ? `${t.pause} (Space)` : `${t.play} (Space)`}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => void playNext()}
              aria-label="Next song"
              className="p-1.5 text-[#F1EDE6] hover:text-[#C6A878] transition-colors cursor-pointer"
              title={t.next}
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[#D6AD73] bg-[#321B22]'
                  : 'text-[#A49C92] hover:text-[#F1EDE6]'
              }`}
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full max-w-xl flex items-center gap-2.5 text-[11px] text-[#A49C92]">
            <span className="w-9 text-right tabular-nums" data-testid="player-current-time">
              {formatMusicTime(currentTime)}
            </span>
            <input
              type="range"
              aria-label="Seek timeline"
              min={0}
              max={effectiveDuration > 0 ? effectiveDuration : 100}
              step={0.5}
              value={Math.min(currentTime, effectiveDuration > 0 ? effectiveDuration : 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="flex-1 h-1.5 accent-[#C6A878] bg-[#22201E] rounded-lg cursor-pointer"
            />
            <span className="w-9 tabular-nums" data-testid="player-total-duration">
              {formatMusicTime(effectiveDuration)}
            </span>
          </div>
        </div>

        {/* Right Volume & Queue */}
        <div className="hidden sm:flex items-center gap-3 w-56 justify-end">
          <button
            type="button"
            onClick={() => setExpandedOpen(true)}
            aria-label="Expand player"
            className="p-2 rounded-lg text-[#A49A8B] hover:text-[#F5F0E8] transition-colors cursor-pointer"
            title={language === 'vi' ? 'Mở trình phát toàn màn hình' : 'Open expanded player'}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setQueueOpen((v) => !v)}
            aria-label="Toggle queue"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              queueOpen ? 'text-[#C6A878] bg-[#321B22]' : 'text-[#A49C92] hover:text-[#F1EDE6]'
            }`}
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="p-2 text-[#A49C92] hover:text-[#F1EDE6] transition-colors cursor-pointer"
            title="Mute / Unmute (M)"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-[#D6AD73]" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.02}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-24 h-1.5 accent-[#C6A878] bg-[#22201E] rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {currentTrack && (
        <div className="music-player-mobile">
          <div className="music-player-mobile-progress" aria-hidden="true">
            <span style={{ width: `${effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0}%` }} />
          </div>
          <button
            type="button"
            className="music-player-mobile-identity text-left"
            onClick={() => setExpandedOpen(true)}
            aria-label={language === 'vi' ? 'Mở trình phát mở rộng' : 'Open expanded player'}
          >
            <img src={currentTrack.artworkUrl} alt="" />
            <span className="min-w-0 flex-1">
              <span className="music-player-mobile-title block">{currentTrack.title}</span>
              <span className="music-player-mobile-artist block">{currentTrack.artist}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFavorite(currentTrack.id)}
            aria-label={fav ? 'Remove current track from favorites' : 'Add current track to favorites'}
            className={fav ? 'text-[#E4D0A0]' : 'text-[#A49A8B]'}
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setQueueOpen((open) => !open)}
            aria-label={language === 'vi' ? 'Mở hàng đợi phát' : 'Open playback queue'}
            aria-expanded={queueOpen}
            className={queueOpen ? 'text-[#E4D0A0]' : 'text-[#A49A8B]'}
          >
            <ListMusic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void togglePlayPause()}
            disabled={isLoadingAudio}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="music-player-mobile-play"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
        </div>
      )}

      {expandedOpen && currentTrack && (
        <div className="music-player-expanded" role="dialog" aria-modal="true" aria-label={language === 'vi' ? 'Trình phát nhạc mở rộng' : 'Expanded music player'}>
          <div className="music-player-expanded-panel">
            <div className="flex items-center justify-between gap-4 mb-6">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#E4D0A0]">
                {language === 'vi' ? 'Đang phát tại Nhà Hát Nhạc' : 'Now playing at Music Hall'}
              </p>
              <button
                type="button"
                onClick={() => setExpandedOpen(false)}
                aria-label={language === 'vi' ? 'Thu gọn trình phát' : 'Close expanded player'}
                className="rounded-full border border-[#C9AA70]/20 p-2.5 text-[#A49A8B] hover:text-[#F5F0E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-7 md:grid-cols-[minmax(220px,0.85fr)_minmax(0,1fr)] md:items-center">
              <img
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                className="mx-auto aspect-square w-full max-w-[420px] rounded-2xl border border-[#C9AA70]/25 object-cover shadow-2xl"
              />
              <div className="min-w-0 space-y-5">
                <div>
                  <h2 className="text-3xl font-semibold leading-tight text-[#F5F0E8] sm:text-4xl" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>{currentTrack.title}</h2>
                  <p className="mt-2 text-sm text-[#A49A8B]">{currentTrack.artist} · {currentTrack.album}</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#A49A8B]">
                  <span className="w-10 text-right tabular-nums">{formatMusicTime(currentTime)}</span>
                  <input
                    type="range"
                    aria-label="Seek timeline"
                    min={0}
                    max={effectiveDuration > 0 ? effectiveDuration : 100}
                    step={0.5}
                    value={Math.min(currentTime, effectiveDuration > 0 ? effectiveDuration : 100)}
                    onChange={(event) => seekTo(Number(event.target.value))}
                    className="min-w-0 flex-1 accent-[#C9AA70]"
                  />
                  <span className="w-10 tabular-nums">{formatMusicTime(effectiveDuration)}</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                  <button type="button" onClick={toggleShuffle} aria-label="Toggle shuffle" aria-pressed={isShuffle} className="rounded-full p-3 text-[#A49A8B] hover:text-[#E4D0A0]"><Shuffle className="h-5 w-5" /></button>
                  <button type="button" onClick={() => void playPrevious()} aria-label="Previous song" className="rounded-full p-3 text-[#F5F0E8]"><SkipBack className="h-5 w-5" /></button>
                  <button type="button" onClick={() => void togglePlayPause()} disabled={isLoadingAudio} aria-label={isPlaying ? 'Pause' : 'Play'} className="grid h-14 w-14 place-items-center rounded-full bg-[#C9AA70] text-[#1d1710] disabled:opacity-50">{isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-1 h-6 w-6 fill-current" />}</button>
                  <button type="button" onClick={() => void playNext()} aria-label="Next song" className="rounded-full p-3 text-[#F5F0E8]"><SkipForward className="h-5 w-5" /></button>
                  <button type="button" onClick={cycleRepeatMode} aria-label={`Repeat mode: ${repeatMode}`} className="rounded-full p-3 text-[#A49A8B] hover:text-[#E4D0A0]">{repeatMode === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}</button>
                  <button type="button" onClick={() => void toggleFavorite(currentTrack.id)} aria-label={fav ? 'Remove current track from favorites' : 'Add current track to favorites'} className={`rounded-full p-3 ${fav ? 'text-[#E4D0A0]' : 'text-[#A49A8B]'}`}><Heart className={`h-5 w-5 ${fav ? 'fill-current' : ''}`} /></button>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-[#C9AA70]/15 pt-4">
                  <span className="text-xs text-[#A49A8B]">{queueTracks.length} {language === 'vi' ? 'bài trong hàng đợi' : 'tracks in queue'}</span>
                  <button type="button" onClick={() => setQueueOpen((open) => !open)} aria-expanded={queueOpen} className="inline-flex items-center gap-2 rounded-full border border-[#C9AA70]/25 px-4 py-2 text-xs text-[#E4D0A0] hover:bg-[#54252F]/30"><ListMusic className="h-4 w-4" />{language === 'vi' ? 'Hàng đợi' : 'Queue'}</button>
                </div>
                {queueOpen && (
                  <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-[#C9AA70]/15 bg-black/20 p-2">
                    {queueTracks.map((track) => (
                      <button key={track.id} type="button" onClick={() => void playTrack(track)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left ${track.id === currentTrack.id ? 'bg-[#54252F]/40' : 'hover:bg-white/5'}`}>
                        <img src={track.artworkUrl} alt="" className="h-9 w-9 rounded-md object-cover" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-xs text-[#F5F0E8]">{track.title}</span><span className="block truncate text-[10px] text-[#A49A8B]">{track.artist}</span></span>
                        <span className="text-[10px] text-[#A49A8B]">{formatMusicTime(track.duration)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
