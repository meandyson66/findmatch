export function VipFeaturedGlowName({
  nickname,
  featured = false,
  accent = '#E8B84A',
  className = '',
}) {
  if (!featured) {
    return <span className={className}>{nickname}</span>
  }

  return (
    <span className={`vip-featured-glow-title ${className}`} style={{ color: accent }}>
      {nickname}
    </span>
  )
}
