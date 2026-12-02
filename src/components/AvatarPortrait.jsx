

export function AvatarPortrait({
  src,
  gradient,
  blurPx = 22,
  className = '',
  alt = '',
}) {
  const g = gradient?.length ? gradient : ['#2e2a26', '#5a4a3a', '#9c958b']

  return (
    <div className={`relative overflow-hidden bg-border-warm ${className}`}>
      {!src && (
        <div
          className="absolute inset-0 scale-110"
          style={{
            background: `linear-gradient(135deg, ${g[0]} 0%, ${g[1]} 45%, ${g[2]} 100%)`,
          }}
        />
      )}
      {src && (
        <img
          src={src}
          alt={alt}
          decoding="async"
          style={{ filter: blurPx ? `blur(${blurPx}px)` : undefined }}
          draggable={false}
          className="avatar-portrait-img pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      )}
    </div>
  )
}

export function AvatarReveal({ src, gradient, alt = '' }) {
  const g = gradient?.length ? gradient : ['#2e2a26', '#5a4a3a', '#9c958b']
  return (
    <div className="relative h-36 overflow-hidden bg-border-warm">
      {!src && (
        <div
          className="h-full w-full"
          style={{ background: `linear-gradient(135deg, ${g.join(', ')})` }}
        />
      )}
      {src && (
        <img
          src={src}
          alt={alt}
          className="avatar-portrait-img h-full w-full object-cover"
        />
      )}
    </div>
  )
}