import { Download, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SheetModal } from './SheetModal'
import {
  getCurrentVersionLabel,
  isAndroidApp,
  requestAndroidUpdate,
} from '../../utils/updateCheck'

export function AppUpdateSheet({ open, remote, onClose, onDismiss }) {
  const [update, setUpdate] = useState(null)
  useEffect(() => {
    const bridge = window.FindMatchUpdater
    if (!bridge) return undefined
    const handle = (event) => {
      try {
        const result = JSON.parse(event.data)
        setUpdate(result)
      } catch {
        setUpdate({ status: 'error', text: '无法读取下载状态，请重试。' })
      }
    }
    bridge.onmessage = handle
    return () => {
      if (bridge.onmessage === handle) bridge.onmessage = null
    }
  }, [])

  if (!remote) return null
  const android = isAndroidApp()
  const busy = update?.status === 'downloading' || update?.status === 'permission'
  const start = () => {
    setUpdate({ status: 'downloading', text: '正在准备下载…' })
    try {
      requestAndroidUpdate(remote)
    } catch (error) {
      setUpdate({ status: 'error', text: error.message })
    }
  }

  return (
    <SheetModal open={open} title="发现新版本" onClose={onClose}>
      <div className="px-4 pb-6">
        <div className="glass-panel rounded-xl px-4 py-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-momo-text">
            <Sparkles className="h-4 w-4 text-momo" />
            {remote.versionName}
          </p>
          <p className="mt-1 text-[11px] text-momo-sub">
            当前 {getCurrentVersionLabel()} → 最新 v{remote.versionName} ({remote.versionCode})
          </p>
          {remote.releaseNotes && (
            <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-momo-text">
              {remote.releaseNotes}
            </p>
          )}
        </div>
        {android && (
          <button
            type="button"
            disabled={busy}
            onClick={start}
            className="glass-primary-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {busy ? '正在更新…' : '下载并安装'}
          </button>
        )}
        {update && <p role="status" className="mt-2 text-center text-xs text-momo-sub">{update.text}</p>}
        <button
          type="button"
          onClick={onDismiss}
          className="mt-2 w-full rounded-xl border border-white/50 py-2.5 text-sm text-momo-sub"
        >
          稍后再说
        </button>
      </div>
    </SheetModal>
  )
}

/** 顶部细条提示（非阻断） */
export function AppUpdateBanner({ remote, onOpen, onDismiss }) {
  if (!remote) return null
  return (
    <div className="glass-bar flex items-center gap-2 border-b border-momo/25 bg-momo/12 px-3 py-2 text-xs">
      <span className="min-w-0 flex-1 text-momo-text">新版本 {remote.versionName} 可用</span>
      <button type="button" onClick={onOpen} className="shrink-0 font-medium text-momo">
        更新
      </button>
      <button type="button" onClick={onDismiss} className="shrink-0 text-momo-sub" aria-label="关闭">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}