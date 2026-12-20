import React from 'react'
import { Waves } from 'lucide-react'
import { useLanguage } from '@/hooks'
import { useWhaleCinematic } from '../hooks/useWhaleCinematic'

export const WhaleController: React.FC = React.memo(() => {
  const { language } = useLanguage()
  const { isCinematicActive, triggerWhaleCinematic } = useWhaleCinematic()

  if (isCinematicActive) return null

  const label = language === 'vi' ? 'Gọi cá voi' : 'Summon whale'

  return (
    <div className="fixed bottom-14 left-4 z-30 pointer-events-auto">
      <button
        type="button"
        onClick={() => triggerWhaleCinematic(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00d2ff]/35 bg-[#071426]/90 px-4 py-2 text-sm font-medium text-[#d9f7ff] shadow-lg shadow-black/30 backdrop-blur-md transition-colors hover:border-[#00d2ff]/70 hover:bg-[#0a1b30] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00d2ff]"
        title={language === 'vi' ? 'Xem cá voi trồi lên khỏi mặt biển' : 'Watch the whale rise above the ocean'}
        aria-label={label}
      >
        <Waves className="h-4 w-4 text-[#00d2ff]" aria-hidden="true" />
        <span>{label}</span>
      </button>
    </div>
  )
})
