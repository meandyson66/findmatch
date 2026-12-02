import { useEffect } from 'react'
import { Mic } from 'lucide-react'

const BAR_COUNT = 24

export function VoiceWavePlayer({ playing, durationMs = 10000, onEnded }) {
  useEffect(() => {
    if (!playing) return undefined
    const stop = setTimeout(() => onEnded?.(), durationMs)
    return () => clearTimeout(stop)
  }, [playing, durationMs, onEnded])

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex h-16 items-end justify-center gap-1">
        {Array.from({ length: BAR_COUNT }, (_, i) => (
          <div
            key={i}
            className="w-1.5 rounded-full bg-gradient-to-t from-neon to-mint"
            style={{ height: playing ? 16 + (i % 5) * 8 : 20 }}
          />
        ))}
      </div>
      <p className="flex items-center gap-1 text-xs text-mist">
        <Mic className="h-3.5 w-3.5 text-neon" />
        {playing ? '播放声波名片…' : '点击瓶子收听 10 秒模拟语音'}
      </p>
    </div>
  )
}