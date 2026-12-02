import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { TAB_ACCENT } from './nav/tabConfig'
import { TabDockDragPill, useTabDockDrag } from './nav/TabDockDragPill'
import { TabDockIcon } from './nav/TabDockIcon'

export function BottomNav({ tabs, committedId }) {
  const { state, patch } = useApp()
  const [dragPreviewId, setDragPreviewId] = useState(null)
  const suppressClickRef = useRef(false)
  const dockRowRef = useRef(null)
  const dockItemRefs = useRef([])

  const drag = useTabDockDrag({
    tabs,
    rowRef: dockRowRef,
    itemRefs: dockItemRefs,
    committedId,
    onSelect: (id) => patch({ tab: id }),
    onDragPreview: setDragPreviewId,
    suppressClickRef,
  })

  useEffect(() => {
    setDragPreviewId(null)
  }, [committedId])

  const unread = useMemo(() => {
    return Object.values(state.chats).filter((c) => (c.unread ?? 0) > 0).length
  }, [state.chats])

  const visualTab = dragPreviewId ?? committedId
  const activeDrag = drag.bindActiveDrag()

  const handleTabClick = (id) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    patch({ tab: id })
  }

  return (
    <div className="tab-liquid-dock-wrap">
      <nav
        className="tab-liquid-dock"
        onPointerDownCapture={() => { suppressClickRef.current = false }}
        aria-label="主导航：点击图标切换，或按住左右拖动切换"
      >
        <ul
          ref={dockRowRef}
          className="relative flex items-stretch justify-between px-1 py-1"
        >
          {tabs.map(({ id, label }, index) => {
            const active = visualTab === id
            const accent = TAB_ACCENT[id]
            const isCommitted = committedId === id
            const dragProps = isCommitted ? activeDrag : {}

            return (
              <li
                key={id}
                ref={(el) => {
                  dockItemRefs.current[index] = el
                }}
                className={`tab-dock-cell relative z-[20] min-w-0 flex-1 ${
                  isCommitted ? 'tab-dock-cell--active-dock' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleTabClick(id)}
                  className="relative flex w-full flex-col items-center gap-0 py-0.5 leading-none"
                  style={dragProps.style}
                  aria-current={isCommitted ? 'page' : undefined}
                  onPointerDown={dragProps.onPointerDown}
                  onTouchStart={dragProps.onTouchStart}
                >
                  <span
                    className="tab-dock-icon-stage relative z-[30] flex h-8 w-8 items-center justify-center"
                  >
                    <span className="relative z-10">
                      <TabDockIcon
                        tabId={id}
                        active={active}
                        accent={accent}
                      />
                    </span>
                    {id === 'messages' && unread > 0 && (
                      <span
                        className="absolute -right-0.5 -top-0.5 z-30 flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-white/80 bg-gradient-to-br from-rose-500 to-orange-400 px-0.5 text-[8px] font-bold text-white shadow-lg"
                      >
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </span>

                  <span
                    className="pointer-events-none relative z-[30] -mt-px max-w-full truncate px-0.5 text-[10px] leading-tight"
                    style={{
                      fontWeight: active ? 600 : 400,
                      background: active
                        ? `linear-gradient(90deg, ${accent.a}, ${accent.b})`
                        : undefined,
                      WebkitBackgroundClip: active ? 'text' : undefined,
                      WebkitTextFillColor: active ? 'transparent' : undefined,
                      color: active ? undefined : '#94A3B8',
                      textShadow: active ? undefined : '0 1px 0 rgba(255, 255, 255, 0.65)',
                    }}
                  >
                    {label}
                  </span>
                </button>
              </li>
            )
          })}
          <TabDockDragPill drag={drag} />
        </ul>
      </nav>
    </div>
  )
}