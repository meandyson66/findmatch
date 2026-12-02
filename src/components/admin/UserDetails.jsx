import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DEMO_FEED_VIDEO, pexelsFeedWide, resolveDemoAvatar } from '../../data/demoAvatars'
import { EDUCATION_OPTIONS, INCOME_OPTIONS } from '../../data/profileOptions'
import { accountApi } from '../../data/accountApi'
import { readUserMedia, writeUserMedia } from './userMedia'

const MEDIA_TYPES = {
  image: { label: '照片', accept: 'image/jpeg,image/png,image/webp,image/avif,image/gif', limit: 10 },
  video: { label: '视频', accept: 'video/mp4,video/webm,video/ogg', limit: 50 },
}

function demoMedia(userId) {
  if (userId !== 'FM-1001') return []
  return [
    { id: 'demo-photo', type: 'image', name: '示例照片', url: resolveDemoAvatar('admin-demo-user', '女') },
    { id: 'demo-video', type: 'video', name: '示例视频', url: DEMO_FEED_VIDEO.url, poster: pexelsFeedWide(DEMO_FEED_VIDEO.posterPhotoId) },
  ]
}

function MediaPreview({ item }) {
  const [objectUrl, setObjectUrl] = useState('')
  useEffect(() => {
    if (!item.file) return undefined
    const url = URL.createObjectURL(item.file)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [item.file])
  const src = item.file ? objectUrl : item.url
  if (!src) return null
  return item.type === 'video'
    ? <video src={src} poster={item.poster} aria-label={item.name} controls preload="metadata" playsInline />
    : <img src={src} alt={item.name} decoding="async" />
}

function UserMedia({ userId, online }) {
  const [media, setMedia] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const download = online ? accountApi('admin/media/' + userId).then(({ media }) => media) : readUserMedia(userId)
    download.then((items) => {
      if (active) setMedia(items ?? demoMedia(userId))
    }).catch(() => {
      if (!active) return
      setMedia(online ? [] : demoMedia(userId))
      setFailed(true)
      setNotice('暂时无法读取媒体，请刷新后重试。')
    })
    return () => { active = false }
  }, [userId, online])

  const save = async (next, message, item, oldId) => {
    setBusy(true)
    setNotice('')
    try {
      if (online) {
        const base = 'admin/media/' + userId
        await accountApi(oldId ? base + '/' + oldId : base, item ? undefined : { remove: true }, item?.file)
        const updated = await accountApi(base)
        setMedia(updated.media)
      } else {
        await writeUserMedia(userId, next)
        setMedia(next)
      }
      setNotice(message)
    } catch (error) {
      setNotice(online ? error.message : '保存失败，可能是可用存储空间不足。请尝试较小的文件。')
    } finally {
      setBusy(false)
    }
  }

  const upload = (event, type, replacementId) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !media || busy) return
    const { label, accept, limit } = MEDIA_TYPES[type]
    if (!accept.split(',').includes(file.type)) {
      setNotice('文件格式不受支持，请选择常见的' + label + '文件。')
      return
    }
    if (file.size > limit * 1024 * 1024) {
      setNotice('单个' + label + '不能超过 ' + limit + ' MB。')
      return
    }
    const item = { id: crypto.randomUUID(), type, name: file.name, file }
    const next = replacementId ? media.map((entry) => entry.id === replacementId ? item : entry) : [...media, item]
    save(next, replacementId ? label + '已替换' : label + '已添加', item, replacementId)
  }

  return (
    <section className="fm-admin-card" aria-label="客户照片和视频">
      <h2>照片与视频</h2>
      <p>{online ? '文件随用户保存在服务端。' : '本机演示素材。'}单张照片最多 10 MB，单个视频最多 50 MB。</p>
      {notice && <p role="status">{notice}</p>}
      {Object.entries(MEDIA_TYPES).map(([type, { label, accept }]) => {
        const items = media?.filter((item) => item.type === type) ?? []
        return (
          <div key={type} className="fm-admin-media-section">
            <h3>{label} <small>{items.length}</small></h3>
            {media === null ? <p>正在读取…</p> : !items.length && <p>暂无{label}</p>}
            <div className="fm-admin-media-grid">
              {items.map((item) => (
                <article key={item.id}>
                  <MediaPreview item={item} />
                  <p title={item.name}>{item.name}</p>
                  <label className="fm-admin-file">
                    替换{label}
                    <input type="file" aria-label={'替换 ' + item.name} accept={accept} disabled={busy || failed} onChange={(event) => upload(event, type, item.id)} />
                  </label>
                  <button type="button" disabled={busy || failed} onClick={() => {
                    if (window.confirm('移除「' + item.name + '」？')) save(media.filter((entry) => entry.id !== item.id), label + '已移除', null, item.id)
                  }}>移除</button>
                </article>
              ))}
            </div>
            <label className="fm-admin-file">
              添加{label}
              <input type="file" aria-label={'添加' + label} accept={accept} disabled={busy || failed || media === null} onChange={(event) => upload(event, type)} />
            </label>
          </div>
        )
      })}
    </section>
  )
}

export function UserDetails({ user, onSave, onBack, online, saving }) {
  const [form, setForm] = useState(() => ({
    name: user.name ?? '',
    city: '',
    gender: '',
    age: '',
    education: '',
    income: '',
    bio: '',
    ...user.profile,
  }))
  const [error, setError] = useState('')
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event) => {
    event.preventDefault()
    const { name, city, bio, ...profile } = form
    if (!name.trim()) {
      setError('请输入昵称。')
      return
    }
    setError('')
    onSave({
      ...user,
      name: name.trim(),
      profile: { ...profile, city: city.trim(), bio: bio.trim() },
    })
  }

  return (
    <div className="fm-admin-user-detail">
      <button type="button" className="fm-admin-back" onClick={onBack}><ArrowLeft size={16} /> 返回用户列表</button>
      <form onSubmit={submit} className="fm-admin-card fm-admin-profile">
        <h2>{user.name}的个人资料</h2>
        <p>{user.id} · {user.phone ?? user.email} · {user.blocked ? '已封禁' : '正常'}</p>
        <div className="fm-admin-profile-grid">
          <label>昵称<input required maxLength={30} value={form.name} onChange={(event) => setField('name', event.target.value)} /></label>
          <label>所在城市<input maxLength={30} value={form.city} onChange={(event) => setField('city', event.target.value)} /></label>
          <label>性别<select value={form.gender} onChange={(event) => setField('gender', event.target.value)}>
            <option value="">未填写</option><option>女</option><option>男</option><option>不公开</option>
          </select></label>
          <label>年龄<input type="number" min="18" max="120" value={form.age} onChange={(event) => setField('age', event.target.value)} /></label>
          <label>学历<select value={form.education} onChange={(event) => setField('education', event.target.value)}>
            <option value="">未填写</option>{EDUCATION_OPTIONS.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label>收入<select value={form.income} onChange={(event) => setField('income', event.target.value)}>
            <option value="">未填写</option>{INCOME_OPTIONS.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label className="fm-admin-profile-bio">个人介绍<textarea rows={3} maxLength={400} value={form.bio} onChange={(event) => setField('bio', event.target.value)} /></label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={saving} className="fm-admin-primary">保存个人资料</button>
      </form>
      <UserMedia userId={user.id} online={online} />
    </div>
  )
}
