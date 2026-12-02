import { Crown, RefreshCw, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ProfileSheet } from '../components/home/ProfileSheet'
import { SoulQuizModal } from '../components/radar/SoulQuizModal'
import { VipMemberCard } from '../components/vip/VipMemberCard'
import { useApp } from '../context/AppContext'
import {
  buildVipMemberList,
  findVipMemberById,
  findVipMemberProfile,
  isVipFeaturedFixedId,
} from '../data/vipMembers'
import { chatIdForRadar } from '../data/storage'
import { getVipPerks } from '../data/vip'
import { isIdentityVerified } from '../utils/identity'

function normalizeSearch(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[–—]/g, '-')
}

function filterVipMembers(list, query) {
  const normalized = normalizeSearch(query).trim().replace(/(\d)\s+岁/g, '$1岁')
  if (!normalized) return list
  const terms = normalized.split(/[\s,，、/]+/).filter(Boolean)
  return list.filter((member) => {
    const searchable = normalizeSearch([
      member.nickname, member.city, member.bio, member.id, member.jobTitle, member.tier?.name,
      member.gender, member.income, member.education, member.age,
    ].join(' '))
    return terms.every((term) => {
      const age = term.match(/^(\d{1,3})岁$/)
      return age ? Number(age[1]) === member.age : searchable.includes(term)
    })
  })
}

export function VipPage({ onOpenChat, messagesEnabled }) {
  const {
    state,
    patch,
    getMergedUser,
    nearbyUsers,
    isRadarUnlocked,
    completeSoulQuiz,
    toggleFollow,
    openRealNameVerify,
  } = useApp()
  const vipPerks = getVipPerks(state.user.vipTotalRecharge ?? 0)
  const [shuffleSeed, setShuffleSeed] = useState(() => Date.now())
  const [toast, setToast] = useState('')
  const [profileMemberId, setProfileMemberId] = useState(null)
  const [quizOpen, setQuizOpen] = useState(false)
  const [targetId, setTargetId] = useState(null)
  const [search, setSearch] = useState('')

  const members = useMemo(
    () => buildVipMemberList(shuffleSeed).members,
    [shuffleSeed]
  )

  const filteredMembers = useMemo(
    () => filterVipMembers(members, search),
    [members, search]
  )

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2200)
  }

  const reshuffle = () => {
    setShuffleSeed(Date.now())
    showToast('已换一批会员')
  }

  const resolveProfile = (memberId) => {
    const member = findVipMemberById(memberId)
    if (member?.linkUserId) {
      const fromNearby = nearbyUsers.find((u) => u.id === member.linkUserId)
      if (fromNearby) return getMergedUser(fromNearby)
    }
    return findVipMemberProfile(memberId)
  }

  const contactId = (member) => member?.linkUserId ?? member?.id

  const openProfile = (member) => {
    setProfileMemberId(member.id)
  }

  const profileUser = profileMemberId ? resolveProfile(profileMemberId) : null
  const activeMember = profileMemberId ? findVipMemberById(profileMemberId) : null
  const greetProfileId = activeMember ? contactId(activeMember) : null
  const resolveContactProfile = (id) => {
    if (!id) return null
    const vipProf = findVipMemberProfile(id)
    if (vipProf) return vipProf
    const n = nearbyUsers.find((u) => u.id === id)
    return n ? getMergedUser(n) : null
  }

  const target = targetId ? resolveContactProfile(targetId) : null
  const profileFollowing = greetProfileId
    ? (state.user.following ?? []).includes(greetProfileId)
    : false

  const greet = (memberOrId) => {
    const id =
      typeof memberOrId === 'string'
        ? memberOrId
        : contactId(memberOrId) ?? memberOrId.id
    setProfileMemberId(null)
    if (isRadarUnlocked(id)) {
      onOpenChat?.(chatIdForRadar(id))
      return
    }
    if (!isIdentityVerified(state.user)) {
      showToast('请先完成实名认证后再发起聊天')
      openRealNameVerify()
      return
    }
    if (vipPerks.skipSoulQuiz) {
      const chatId = completeSoulQuiz(id, {}, true)
      if (chatId) {
        showToast('至尊特权：已跳过默契测试')
        patch({ tab: 'messages' })
        onOpenChat?.(chatId)
      }
      return
    }
    setTargetId(id)
    setQuizOpen(true)
  }

  const handleQuizComplete = (answers, matched) => {
    setQuizOpen(false)
    if (!targetId) return
    if (!matched) {
      showToast('默契度不足，再试一次吧')
      return
    }
    const chatId = completeSoulQuiz(targetId, answers, matched)
    if (chatId === 'NEED_IDENTITY') {
      showToast('请先完成实名认证')
      openRealNameVerify()
      return
    }
    if (chatId) {
      patch({ tab: 'messages' })
      onOpenChat?.(chatId)
    }
    setTargetId(null)
  }

  return (
    <div className="relative flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="glass-bar border-b px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <h1 className="flex items-center gap-2 text-[17px] font-semibold text-momo-text">
              <Crown className="h-5 w-5 text-amber-600" />
              会员嘉宾
            </h1>
            <button
              type="button"
              onClick={reshuffle}
              className="rounded-full p-1.5 text-momo-text active:bg-white/40 disabled:opacity-50"
              title="换一批"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          </div>
          <p className="text-[10px] text-momo-sub">平台会员 · 点头像查看资料并沟通</p>
          <div className="glass-input mt-2 flex items-center gap-2 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-momo-sub" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="搜索会员"
              placeholder="搜昵称、城市、ID、收入、学历、年龄"
              className="w-full bg-transparent text-sm text-momo-text outline-none placeholder:text-momo-sub"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label="清空关键词" className="text-momo-sub">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {search.trim() && (
            <p className="mt-1 text-[11px] text-momo-sub" aria-live="polite">
              {filteredMembers.length} 位匹配会员
            </p>
          )}
        </header>
        <div className="px-3 pb-4">
          <div className="glass-panel mt-2 overflow-hidden px-2 py-1">
            {filteredMembers.length === 0 ? (
              <p className="px-3 py-10 text-center text-sm text-momo-sub">
                {search.trim() ? '没有匹配的会员' : '暂无会员展示'}
              </p>
            ) : (
              filteredMembers.map((m) => (
                <VipMemberCard key={m.id} member={m} onPress={openProfile} />
              ))
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-xs text-white">
          {toast}
        </div>
      )}

      <ProfileSheet
        user={profileUser}
        open={Boolean(profileMemberId && profileUser)}
        onClose={() => setProfileMemberId(null)}
        onGreet={messagesEnabled ? () => {
          if (activeMember) greet(activeMember)
          else if (greetProfileId) greet(greetProfileId)
        } : undefined}
        isFollowing={profileFollowing}
        onToggleFollow={() => {
          if (!greetProfileId) return
          toggleFollow(greetProfileId)
          showToast(profileFollowing ? '已取消关注' : '关注成功')
        }}
        greeted={greetProfileId ? isRadarUnlocked(greetProfileId) : false}
        glowNickname={profileMemberId ? isVipFeaturedFixedId(profileMemberId) : false}
      />

      <SoulQuizModal
        open={messagesEnabled && quizOpen}
        profile={target}
        onClose={() => {
          setQuizOpen(false)
          setTargetId(null)
        }}
        onComplete={handleQuizComplete}
        minMatch={vipPerks.soulQuizMinMatch}
      />
    </div>
  )
}