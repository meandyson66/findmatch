import { emotionColor } from '../../data/storage'

export function EmotionBar({ lab }) {
  const color = emotionColor(lab)
  return (
    <div
      className="h-1 w-full rounded-full"
      style={{ background: `linear-gradient(90deg, #5B8FB9 0%, ${color} 55%, #E07A38 100%)` }}
    />
  )
}