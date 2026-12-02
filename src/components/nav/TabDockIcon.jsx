import { Crown, HeartHandshake, Home, MessageCircle, UserRound } from 'lucide-react'

const icons = {
  home: Home,
  vip: Crown,
  matchmaker: HeartHandshake,
  messages: MessageCircle,
  me: UserRound,
}

export function TabDockIcon({ tabId, active, accent }) {
  const Icon = icons[tabId]
  return (
    <Icon
      aria-hidden
      className="h-5 w-5"
      strokeWidth={active ? 2.35 : 1.75}
      style={{ color: active ? accent.a : '#64748B' }}
    />
  )
}
