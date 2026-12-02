import { ChevronLeft, ChevronRight, Megaphone, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { accountApi } from '../../data/accountApi'
import { DEFAULT_HOME_PROMOS, loadHomePromos, PROMO_STORAGE_KEY } from '../../data/homePromos'

const ROTATION_DELAY_MS = 3000

function slideBg(item) {
  const [a, b] = item.accent ?? ['#5B8FB9', '#3EB575']
  return `linear-gradient(135deg, ${a}ee 0%, ${b}cc 55%, ${a}99 100%)`
}

export function HomePromoShowcase({ onNavigate, onToast }) {
  const online = import.meta.env.VITE_REAL_ACCOUNTS === '1'
  const [items, setItems] = useState(() => online ? [] : loadHomePromos())
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [videoPlaying, setVideoPlaying] = useState(false)
  const videoRef = useRef(null)
  const item = items[index] ?? items[0]
  const selectSlide = (nextIndex) => {
    if (index === nextIndex) return
    setVideoPlaying(false)
    setIndex(nextIndex)
  }
  const go = (delta) => selectSlide((index + delta + items.length) % items.length)

  useEffect(() => {
    if (online) {
      let active = true
      let last = ''
      const fetchPromos = () => accountApi('config').then(({ promos }) => {
        const entries = (promos ?? DEFAULT_HOME_PROMOS).filter((entry) => !entry.hidden)
        const signature = JSON.stringify(entries)
        if (!active || signature === last) return
        last = signature
        setItems(entries)
        setIndex(0)
        setVideoPlaying(false)
      }).catch(() => {})
      fetchPromos()
      window.addEventListener('focus', fetchPromos)
      return () => {
        active = false
        window.removeEventListener('focus', fetchPromos)
      }
    }
    const refresh = (event) => {
      if (event.key !== null && event.key !== PROMO_STORAGE_KEY) return
      setItems(loadHomePromos())
      setIndex(0)
      setVideoPlaying(false)
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [online])

  useEffect(() => {
    if (paused || videoPlaying || items.length < 2) return undefined

    let timer
    const schedule = () => {
      window.clearTimeout(timer)
      if (!document.hidden) {
        timer = window.setTimeout(() => {
          setIndex((current) => (current + 1) % items.length)
        }, ROTATION_DELAY_MS)
      }
    }

    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [index, items, paused, videoPlaying])

  if (!item) return null

  const handleAction = () => {
    if (item.type === 'video') {
      if (item.videoSrc && videoRef.current) {
        const video = videoRef.current
        if (videoPlaying) {
          video.pause()
          setVideoPlaying(false)
        } else {
          setVideoPlaying(true)
          video.play().catch(() => {
            if (videoRef.current !== video) return
            setVideoPlaying(false)
            onToast?.('视频暂时无法播放')
          })
        }
        return
      }
      onToast?.('视频位已预留：在 homePromos 配置 videoSrc 即可播放')
      return
    }
    if (item.action?.tab) onNavigate?.(item.action.tab)
    else if (item.link) window.open(item.link, '_blank', 'noopener,noreferrer')
    else onToast?.(item.title)
  }

  return (
    <div className="mt-2 px-3">
      <div className="mb-1.5 flex items-center justify-between">
        <p className="flex items-center gap-1 text-[10px] font-medium text-momo-sub">
          <Megaphone className="h-3 w-3" />
          焦点展示
        </p>
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setPaused((current) => !current)}
            className="flex items-center gap-1 px-1 py-0.5 text-[11px] text-momo-sub"
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
            {paused ? '继续轮播' : '暂停轮播'}
          </button>
        )}
      </div>

      <div className="promo-liquid-shell relative overflow-hidden">
        <div className="promo-liquid-stage relative z-[2] overflow-hidden">
          <>
            <button
              key={item.id}
              type="button"
              onClick={handleAction}
              className="relative block h-[140px] w-full overflow-hidden text-left"
              style={{ background: item.imageUrl ? undefined : slideBg(item) }}
            >
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}
              {item.type === 'video' && item.videoSrc && (
                <video
                  ref={videoRef}
                  src={item.videoSrc}
                  poster={item.videoPoster}
                  className="absolute inset-0 h-full w-full object-cover"
                  preload="none"
                  playsInline
                  muted
                  loop
                  onClick={(e) => e.stopPropagation()}
                />
              )}
              <VideoOverlay
                type={item.type}
                videoPlaying={videoPlaying}
                hasVideoSrc={Boolean(item.videoSrc)}
              />
              <div className="promo-slide-glass absolute inset-0" aria-hidden />
              <div className="absolute bottom-0 left-0 right-0 z-[1] p-3 pt-8">
                <p className="text-[16px] font-semibold leading-tight text-white drop-shadow-md">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-white/92">{item.subtitle}</p>
                )}
              </div>
            </button>
          </>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  go(-1)
                }}
                className="promo-nav-btn absolute left-1.5 top-1/2 z-10 -translate-y-1/2"
                aria-label="上一条"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  go(1)
                }}
                className="promo-nav-btn absolute right-1.5 top-1/2 z-10 -translate-y-1/2"
                aria-label="下一条"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <div className="relative z-[2] border-t border-white/30 py-1.5">
          <div className="promo-marquee-track">
            {items.map((p, i) => (
              <button
                key={`${p.id}-cap-${i}`}
                type="button"
                onClick={() => selectSlide(i)}
                className={`promo-caption-chip ${i === index ? 'promo-caption-chip-active' : ''}`}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {items.length > 1 && (
          <div className="relative z-[2] flex justify-center gap-1 pb-2 pt-0.5">
            {items.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectSlide(i)}
                className={`promo-dot ${i === index ? 'promo-dot-active' : ''}`}
                aria-label={`第 ${i + 1} 条`}
                aria-pressed={i === index}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function VideoOverlay({ type, videoPlaying, hasVideoSrc }) {
  if (type !== 'video') return null
  return (
    <div className="absolute inset-0 z-[1] flex items-center justify-center">
      <span
        className={`promo-play-orb flex h-12 w-12 items-center justify-center ${
          videoPlaying && hasVideoSrc ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Play className="h-6 w-6 fill-white text-white" />
      </span>
    </div>
  )
}