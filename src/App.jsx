import { useEffect, useMemo, useState } from 'react'
import { BottomNav } from './components/BottomNav'
import { MainTabPager } from './components/nav/MainTabPager'
import { ChatRoom } from './components/chat/ChatRoom'
import { PhoneFrame } from './components/PhoneFrame'
import { useApp } from './context/AppContext'
import { HomePage } from './pages/HomePage'
import { MatchmakerPage } from './pages/MatchmakerPage'
import { MessagesPage } from './pages/MessagesPage'
import { MePage } from './pages/MePage'
import { VipPage } from './pages/VipPage'
import { AppUpdateBanner, AppUpdateSheet } from './components/me/AppUpdateSheet'
import { TABS } from './components/nav/tabConfig'
import { useLocalFeatures } from './hooks/useLocalFeatures'
import { useAppUpdate } from './hooks/useAppUpdate'

export default function App() {
  const { state, patch } = useApp()
  const features = useLocalFeatures()
  const tabs = useMemo(() => TABS.filter(({ id }) => !['vip', 'matchmaker', 'messages'].includes(id) || features[id]),
    [features.vip, features.matchmaker, features.messages])
  const tab = tabs.some(({ id }) => id === state.tab) ? state.tab : 'home'
  const [chatId, setChatId] = useState(null)
  const [chatBoot, setChatBoot] = useState(null)
  const {
    remote,
    sheetOpen,
    setSheetOpen,
    checking,
    error: updateError,
    checkForUpdate,
    dismiss,
    showBanner,
  } = useAppUpdate()

  useEffect(() => {
    if (tab !== state.tab) patch({ tab })
  }, [tab, state.tab, patch])

  useEffect(() => {
    if (!features.messages) {
      setChatId(null)
      setChatBoot(null)
    }
  }, [features.messages])

  const openChat = (id, boot) => {
    if (!features.messages) return
    setChatId(id)
    setChatBoot(boot ?? null)
  }

  const closeChat = () => {
    setChatId(null)
    setChatBoot(null)
  }

  return (
    <PhoneFrame>
      <div className="relative flex h-full flex-col">
        {showBanner && (
          <AppUpdateBanner
            remote={remote}
            onOpen={() => setSheetOpen(true)}
            onDismiss={dismiss}
          />
        )}
        <MainTabPager tab={tab}>
          {tab === 'home' && <HomePage features={features} onOpenChat={openChat} />}
          {tab === 'vip' && <VipPage onOpenChat={openChat} messagesEnabled={features.messages} />}
          {tab === 'matchmaker' && <MatchmakerPage features={features} onOpenChat={openChat} />}
          {tab === 'messages' && <MessagesPage onOpenChat={openChat} />}
          {tab === 'me' && (
            <MePage
              features={features}
              onOpenChat={openChat}
              onCheckUpdate={() => checkForUpdate({ openSheetOnNew: true })}
              updateChecking={checking}
              updateMessage={updateError}
            />
          )}
        </MainTabPager>
        {(!chatId || !features.messages) && <BottomNav key={tabs.map(({ id }) => id).join(",")} tabs={tabs} committedId={tab} />}
        <>
          {chatId && features.messages && (
            <ChatRoom
              features={features}
              chatId={chatId}
              boot={chatBoot}
              onBootConsumed={() => setChatBoot(null)}
              onClose={closeChat}
            />
          )}
        </>
        <AppUpdateSheet
          open={sheetOpen}
          remote={remote}
          onClose={() => setSheetOpen(false)}
          onDismiss={dismiss}
        />
      </div>
    </PhoneFrame>
  )
}