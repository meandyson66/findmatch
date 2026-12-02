import { ArrowLeft, ArrowUpRight, Camera, MessageCircle, Radio, Send, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { resolveDemoAvatar } from '../../data/demoAvatars'
import { MomoAvatar } from '../MomoAvatar'

const guestImage = resolveDemoAvatar('live-guest')
const conversation = [
  ['红娘', '欢迎来到周末相亲局。阿哲，如果在上海约第一次见面，你会选哪里？'],
  ['阿哲', '我会选徐汇滨江。可以边走边聊，觉得合拍再一起喝咖啡。'],
  ['佳佳', '我也喜欢散步。第一次见面有个轻松的安排，比坐着问问题自然。'],
  ['红娘', '你们都喜欢慢慢熟悉。除了散步，最近还有什么想一起尝试的？'],
  ['阿哲', '我想去看摄影展。佳佳，你平时喜欢拍照吗？'],
  ['佳佳', '喜欢！我会拍街边的花和小店，下次可以一起逛展。'],
]

const guests = [
  { name: '阿哲', image: guestImage, color: '#5372AF' },
  { name: '佳佳', image: resolveDemoAvatar('live-guest-2', '女'), color: '#B45082' },
]

const chatSeed = [
  { id: 'welcome', name: '场控', text: '欢迎旁听！想和红娘互动，可以在下方留言。' },
  { id: 'viewer', name: '云朵', text: '散步约会这个提议不错。' },
]

function LiveStage({ host, dialogue }) {
  const participants = [
    { name: host.name, image: host.avatarImage, color: '#B7546A' },
    ...guests,
  ]
  return (
    <div className="rounded-xl bg-slate-950 p-2 text-white">
      <div className="grid grid-cols-3 gap-1.5">
        {participants.map(({ name, image, color }, index) => (
          <div key={name} className="flex min-w-0 flex-col items-center gap-2 rounded-lg bg-slate-800 px-1 py-2.5">
            <MomoAvatar nickname={name} imageUrl={image} accent={color} size={46} />
            <span className="max-w-full truncate text-[11px]">{index === 0 ? name + ' · 主持' : name}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 min-h-10 rounded-md bg-slate-900 px-2 py-1.5 text-xs leading-5 text-slate-100">
        <span className="font-semibold text-rose-200">{dialogue[0]}：</span>
        {dialogue[1]}
      </p>
    </div>
  )
}

function CameraPreview() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const attempt = useRef(0)
  const [status, setStatus] = useState('idle')

  const stop = () => {
    attempt.current += 1
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => () => {
    attempt.current += 1
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const start = async () => {
    const current = ++attempt.current
    setStatus('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (current !== attempt.current || !videoRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      videoRef.current.srcObject = stream
      setStatus('on')
    } catch {
      if (current === attempt.current) setStatus('error')
    }
  }

  return (
    <div className="mt-2">
      <p className="mb-2 text-xs text-slate-600">本机摄像头预览，仅你可见。</p>
      <video
        ref={videoRef}
        aria-label="我的摄像头预览"
        autoPlay
        muted
        playsInline
        className={status === 'on' ? 'mb-2 max-h-32 w-full rounded-lg bg-slate-950 object-contain' : 'hidden'}
      />
      <button
        type="button"
        disabled={status === 'starting'}
        onClick={status === 'on' ? () => { stop(); setStatus('idle') } : start}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 disabled:opacity-50"
      >
        <Camera size={14} />
        {status === 'on' ? '关闭摄像头' : status === 'starting' ? '等待摄像头授权' : '开启本机摄像头'}
      </button>
      {status === 'error' && <p role="alert" className="mt-1 text-xs text-rose-800">摄像头不可用，请检查浏览器权限或设备连接。</p>}
    </div>
  )
}

export function MatchmakerLive({ host, viewerName, chatEnabled, videoEnabled }) {
  const [open, setOpen] = useState(false)
  const [line, setLine] = useState(0)
  const [messages, setMessages] = useState(chatSeed)
  const [draft, setDraft] = useState('')
  const [request, setRequest] = useState('idle')
  const [showHostControls, setShowHostControls] = useState(false)
  const messageId = useRef(0)
  const chatList = useRef(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setLine((current) => (current + 1) % conversation.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (open && chatList.current) chatList.current.scrollTop = chatList.current.scrollHeight
  }, [open, messages])

  const close = () => {
    if (request === 'joined') setRequest('idle')
    setOpen(false)
  }

  const send = (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    const message = { id: 'local-' + ++messageId.current, name: viewerName || '我', text }
    setMessages((current) => [...current.slice(-99), message])
    setDraft('')
  }

  const stage = <LiveStage host={host} dialogue={conversation[line]} />

  if (!open) {
    return (
      <section aria-label="红娘相亲直播预览" className="mb-3 rounded-2xl border border-rose-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-rose-950">周末相亲局</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-1 text-[11px] font-medium text-rose-800">
            <Radio size={13} /> 直播演示
          </span>
        </div>
        {stage}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-2 flex w-full items-center justify-between rounded-xl bg-rose-700 px-3 py-2.5 text-sm font-medium text-white hover:bg-rose-800"
        >
          进入直播间
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </section>
    )
  }

  return (
    <section aria-label="相亲直播间" className="absolute inset-0 z-30 overflow-y-auto bg-rose-50 text-slate-900">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-rose-100 bg-rose-50 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" aria-label="返回红娘页" onClick={close} className="rounded-lg p-2 text-rose-900">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-sm font-semibold">周末相亲局</h2>
          <p className="text-[11px] text-slate-600">直播演示 · 互动仅保留在本次页面</p>
        </div>
      </header>
      <div className="space-y-3 p-3">
        {stage}
        {videoEnabled && (
          <section aria-label="视频连麦" className="rounded-xl border border-rose-200 bg-white p-3">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Video size={16} /> 视频连麦</h3>
            <p role="status" className="mt-1 text-xs text-slate-600">
              {{
                idle: '先向红娘申请，获准后可加入。',
                pending: '申请已提交，等待红娘同意。',
                declined: '红娘未同意本次申请，可以稍后再申请。',
                approved: '红娘已同意，可以加入视频。',
                joined: '已加入演示连麦。',
              }[request]}
            </p>
            <button
              type="button"
              disabled={request === 'pending'}
              onClick={() => setRequest((current) => {
                if (current === 'approved') return 'joined'
                if (current === 'joined') return 'idle'
                return current === 'pending' ? current : 'pending'
              })}
              className="mt-2 rounded-lg bg-rose-700 px-3 py-2 text-xs font-medium text-white disabled:bg-slate-200 disabled:text-slate-600"
            >
              {{ idle: '申请视频连麦', pending: '等待审核', declined: '重新申请', approved: '加入视频', joined: '退出视频' }[request]}
            </button>
            {request === 'pending' && (
              <button type="button" onClick={() => setRequest('idle')} className="ml-3 text-xs text-slate-700">
                撤回申请
              </button>
            )}
            {request === 'joined' && <CameraPreview />}
          </section>
        )}

        {chatEnabled && (
          <section aria-labelledby="live-chat-title" className="rounded-xl border border-rose-200 bg-white p-3">
            <h3 id="live-chat-title" className="flex items-center gap-1.5 text-sm font-semibold">
              <MessageCircle size={16} /> 直播聊天
            </h3>
            <div ref={chatList} role="log" aria-labelledby="live-chat-title" className="mt-2 max-h-36 space-y-2 overflow-y-auto">
              {messages.map(({ id, name, text }) => (
                <p key={id} className="break-words text-xs leading-5">
                  <span className="mr-2 font-semibold text-rose-800">{name}</span>{text}
                </p>
              ))}
            </div>
            <form onSubmit={send} className="mt-3 flex gap-2">
              <input
                aria-label="直播聊天消息"
                placeholder="和大家聊聊"
                maxLength={200}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
              <button aria-label="发送聊天消息" type="submit" disabled={!draft.trim()} className="rounded-lg bg-rose-700 px-3 text-white disabled:opacity-40">
                <Send size={15} />
              </button>
            </form>
          </section>
        )}

        {videoEnabled && (
          <section aria-label="红娘审核演示" className="rounded-xl border border-slate-200 bg-white p-3">
            <button type="button" aria-expanded={showHostControls} onClick={() => setShowHostControls((visible) => !visible)} className="text-xs font-semibold text-slate-700">
              {showHostControls ? '收起红娘端演示' : '展开红娘端演示'}
            </button>
            {showHostControls && (
              <div className="mt-2">
                <p className="text-xs text-slate-600">审核用角色模拟，操作代表红娘处理申请。</p>
                {request === 'pending' ? (
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setRequest((current) => current === 'pending' ? 'approved' : current)} className="rounded-lg bg-rose-700 px-3 py-2 text-xs text-white">红娘同意</button>
                    <button type="button" onClick={() => setRequest((current) => current === 'pending' ? 'declined' : current)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">红娘拒绝</button>
                  </div>
                ) : <p className="mt-2 text-xs text-slate-600">暂无待审核申请。</p>}
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  )
}
