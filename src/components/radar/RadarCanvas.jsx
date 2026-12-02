import { AvatarGlow } from '../AvatarGlow'

export function RadarCanvas({ profiles, onSelect, selectedId }) {
  const size = 280
  const cx = size / 2
  const cy = size / 2
  const rMax = size * 0.42

  return (
    <div className="relative mx-auto flex items-center justify-center" style={{ width: size, height: size }}>
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="absolute rounded-full border border-neon/25"
          style={{ width: rMax * 2 * (i / 3), height: rMax * 2 * (i / 3) }}
        />
      ))}
      <div
        className="absolute rounded-full bg-gradient-to-br from-neon/30 to-mint/20"
        style={{ width: 56, height: 56, boxShadow: '0 0 32px rgba(168,85,247,0.5)' }}
      >
        <div className="flex h-full w-full items-center justify-center text-xs font-medium text-parchment">
          你
        </div>
      </div>
      {profiles.map((p) => {
        const rad = (p.angle * Math.PI) / 180
        const dist = p.radius * rMax
        const x = cx + Math.cos(rad) * dist - 22
        const y = cy + Math.sin(rad) * dist - 22
        const active = selectedId === p.id
        return (
          <button
            key={p.id}
            type="button"
            className={`absolute z-10 rounded-full ${active ? "ring-2 ring-mint" : ""}`}
            aria-pressed={active}
            style={{ left: x, top: y }}
            onClick={() => onSelect(p.id)}
          >
            <AvatarGlow nickname={p.nickname} accent={p.accent} size={44} blur={p.blur} />
          </button>
        )
      })}
    </div>
  )
}