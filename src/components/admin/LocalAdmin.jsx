import { ArrowDown, ArrowUp, ArrowUpRight, BarChart3, Images, LayoutDashboard, ListChecks, SlidersHorizontal, Ticket, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DEFAULT_HOME_PROMOS, loadHomePromos, PROMO_STORAGE_KEY } from '../../data/homePromos'
import { FEATURE_KEY, FEATURES, FEATURE_GROUPS, loadFeatures, loadLocalData, normalizeFeatures } from '../../data/localAdmin'
import { accountApi } from '../../data/accountApi'
import { PostsAdmin } from './PostsAdmin'
import { UserDetails } from './UserDetails'
import './localAdmin.css'

const ADMIN_KEY = 'findmatch-admin-demo-v1'
const NAV = [
  ['overview', '数据总览', LayoutDashboard],
  ['users', '用户管理', Users],
  ['posts', '动态管理', ListChecks],
  ['invites', '内测邀请码', Ticket],
  ['promos', '首页展示', Images],
  ['features', '功能开关', SlidersHorizontal],
]

function initialData() {
  const today = Date.now()
  const day = 86400000
  return {
    users: ['小林', '云朵', '阿哲', '佳佳', '晚风', '陈晨'].map((name, index) => ({
      id: 'FM-' + (1001 + index),
      name,
      email: 'tester' + (index + 1) + '@example.test',
      created: today - day * [0, 0, 1, 3, 8, 12][index],
      blocked: index === 5,
    })),
    invites: [],
  }
}

function formatDate(value) {
  return new Date(value).toLocaleString('zh-CN', { dateStyle: 'short', timeStyle: 'short' })
}

function PromoEditor({ item, onSave, onCancel, saving }) {
  const [draft, setDraft] = useState(item)
  const set = (key, value) => setDraft((current) => ({ ...current, [key]: value }))
  const submit = (event) => {
    event.preventDefault()
    const title = draft.title.trim()
    const imageUrl = draft.imageUrl?.trim() ?? ''
    if (!title || (imageUrl && !/^https?:\/\//i.test(imageUrl))) return
    onSave({ ...draft, title, subtitle: draft.subtitle?.trim() ?? '', imageUrl })
  }

  return (
    <form className="fm-admin-editor" onSubmit={submit}>
      <h3>{item.title ? '编辑展示' : '新增广告'}</h3>
      <label>标题<input required maxLength={60} value={draft.title} onChange={(event) => set('title', event.target.value)} /></label>
      <label>副标题<input maxLength={100} value={draft.subtitle ?? ''} onChange={(event) => set('subtitle', event.target.value)} /></label>
      <label>图片地址<input type="url" pattern="https?://.+" value={draft.imageUrl ?? ''} placeholder="https://…" onChange={(event) => set('imageUrl', event.target.value)} /></label>
      <div className="fm-admin-actions">
        <button type="submit" disabled={saving} className="fm-admin-primary">保存展示</button>
        <button type="button" onClick={onCancel}>取消</button>
      </div>
    </form>
  )
}

export function LocalAdmin({ online = false }) {
  const [page, setPage] = useState('overview')
  const [data, setData] = useState(() => online ? { users: [], invites: [] } : loadLocalData(ADMIN_KEY, initialData()))
  const [promos, setPromos] = useState(() => loadHomePromos({ includeHidden: true }))
  const [features, setFeatures] = useState(loadFeatures)
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState('')

  const [loading, setLoading] = useState(online)
  const [saving, setSaving] = useState(false)
  const refreshOnline = async () => {
    setLoading(true)
    try {
      const result = await accountApi('admin/overview')
      setData({ users: result.users, invites: [] })
      setPromos(result.promos ?? DEFAULT_HOME_PROMOS)
      setFeatures(normalizeFeatures(result.features))
    } catch (error) {
      setNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    document.title = online ? 'FindMatch · 账号管理' : 'FindMatch · 本机管理'
    if (online) refreshOnline()
  }, [online])

  const writeOnline = async (path, value, apply, message) => {
    setSaving(true)
    try {
      await accountApi(path, value)
      apply()
      setNotice(message)
      return true
    } catch (error) {
      setNotice(error.message)
      return false
    } finally {
      setSaving(false)
    }
  }

  const save = (key, value, update, message) => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      update(value)
      setNotice(message)
      return true
    } catch {
      setNotice('保存失败，请检查浏览器的站点存储设置。')
      return false
    }
  }

  const saveData = (next, message) => save(ADMIN_KEY, next, setData, message)
  const savePromos = (next, message) => online
    ? writeOnline('admin/settings', { promos: next }, () => setPromos(next), message)
    : save(PROMO_STORAGE_KEY, next, setPromos, message)
  const saveFeature = (id, enabled, message) => {
    const next = { ...features, [id]: enabled }
    return online
      ? writeOnline('admin/settings', { features: { [id]: enabled } }, () => setFeatures(next), message)
      : save(FEATURE_KEY, next, setFeatures, message)
  }
  const enabled = (id) => {
    const parent = FEATURES.find((feature) => feature.id === id)?.parent
    return features[id] && (!parent || enabled(parent))
  }
  const updateUser = (updated, block = false) => {
    const update = (previous) => ({ ...previous, users: previous.users.map((user) => user.id === updated.id ? updated : user) })
    const message = block ? updated.blocked ? '已封禁账号' : '已恢复账号' : '个人资料已保存'
    if (!online) return saveData(update(data), message)
    return writeOnline(
      block ? 'admin/block' : 'admin/profile',
      block ? { id: updated.id, blocked: updated.blocked } : { id: updated.id, name: updated.name, profile: updated.profile },
      () => setData(update),
      message,
    )
  }
  const createInvite = () => {
    const code = 'FM-' + crypto.randomUUID().slice(0, 8).toUpperCase()
    const invite = { code, status: 'unused', created: Date.now() }
    saveData({ ...data, invites: [invite, ...data.invites] }, '已生成一次性内测邀请码')
  }

  const changeInvite = (code, status) => {
    const invite = data.invites.find((item) => item.code === code)
    if (invite?.status !== 'unused') return
    const invites = data.invites.map((item) => item.code === code ? { ...item, status } : item)
    if (status === 'revoked') {
      saveData({ ...data, invites }, '邀请码已撤销')
      return
    }
    const number = data.users.length + 1001
    const user = { id: 'FM-' + number, name: '内测用户 ' + number, email: 'tester' + number + '@example.test', created: Date.now(), blocked: false }
    saveData({ invites, users: [user, ...data.users] }, '模拟注册成功，用户已加入统计')
  }

  const movePromo = (index, direction) => {
    const next = [...promos]
    const [item] = next.splice(index, 1)
    next.splice(index + direction, 0, item)
    savePromos(next, '首页展示顺序已更新')
  }

  const today = new Date().toDateString()
  const overview = [
    ['累计注册', data.users.length],
    ['今日注册', data.users.filter((user) => new Date(user.created).toDateString() === today).length],
    ['封禁用户', data.users.filter((user) => user.blocked).length],
    ...(!online ? [['已使用邀请码', data.invites.filter((invite) => invite.status === 'used').length]] : []),
  ]
  const query = search.trim().toLowerCase()
  const users = data.users.filter((user) => [user.name, user.id, user.phone, user.email].some((value) => String(value ?? '').toLowerCase().includes(query)))
  const selectedUser = data.users.find((user) => user.id === selectedUserId)
  const clientUrl = window.location.pathname

  return (
    <div className="fm-admin">
      <aside className="fm-admin-sidebar">
        <div className="fm-admin-brand"><BarChart3 size={23} /> FindMatch 管理台</div>
        <nav aria-label="后台菜单">
          {NAV.filter(([id]) => online ? id !== 'invites' : id !== 'posts').map(([id, label, Icon]) => (
            <button key={id} type="button" aria-current={page === id ? 'page' : undefined} onClick={() => { setPage(id); setNotice('') }}>
              <Icon size={17} /> {label}
            </button>
          ))}
        </nav>
        <a href={clientUrl} target="_blank" rel="noreferrer">打开客户端预览 <ArrowUpRight size={15} /></a>
      </aside>

      <main className="fm-admin-main">
        <header className="fm-admin-header">
          <div>
            <h1>{NAV.find(([id]) => id === page)[1]}</h1>
            <p>{online ? '真实账号 · 数据保存在服务端' : '本机模拟 · 用户和邀请码为演示数据'}</p>
          </div>
          {online && <button type="button" className="fm-admin-back" disabled={loading || saving} onClick={refreshOnline}>{loading ? '正在读取…' : '刷新数据'}</button>}
        </header>
        {notice && <p className="fm-admin-notice" role="status">{notice}</p>}

        {page === 'overview' && (
          <section aria-label="注册统计" className="fm-admin-metrics">
            {overview.map(([label, value]) => (
              <div key={label} className="fm-admin-card"><span>{label}</span><strong>{value}</strong></div>
            ))}
          </section>
        )}

        {page === 'posts' && online && <PostsAdmin />}

        {page === 'users' && selectedUser && (
          <UserDetails
            key={selectedUser.id}
            user={selectedUser}
            onBack={() => { setSelectedUserId(null); setNotice('') }}
            online={online}
            saving={saving}
            onSave={updateUser}
          />
        )}

        {page === 'users' && !selectedUser && (
          <section className="fm-admin-card">
            <div className="fm-admin-toolbar">
              <input aria-label="搜索用户" placeholder="搜索昵称、账号 ID、手机号或邮箱" value={search} onChange={(event) => setSearch(event.target.value)} />
              <span>{users.length} 位用户</span>
            </div>
            <div className="fm-admin-table">
              <table>
                <thead><tr><th>用户</th><th>注册时间</th><th>状态</th><th>操作</th></tr></thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td><strong>{user.name}</strong><small>{user.id} · {user.phone ?? user.email}</small></td>
                      <td>{formatDate(user.created)}</td>
                      <td>{user.blocked ? '已封禁' : '正常'}</td>
                      <td className="fm-admin-actions"><button type="button" aria-label={'查看资料 ' + user.name} onClick={() => setSelectedUserId(user.id)}>查看资料</button><button type="button" aria-label={(user.blocked ? '恢复 ' : '封禁 ') + user.name} disabled={saving} onClick={() => updateUser({ ...user, blocked: !user.blocked }, true)}>{user.blocked ? '恢复' : '封禁'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!users.length && <p>没有找到匹配的用户。</p>}
          </section>
        )}

        {page === 'invites' && (
          <section className="fm-admin-card">
            <div className="fm-admin-toolbar">
              <span>生成邀请码后，可模拟朋友用它注册。</span>
              <button type="button" className="fm-admin-primary" onClick={createInvite}>生成邀请码</button>
            </div>
            {data.invites.length ? (
              <div className="fm-admin-table"><table>
                <thead><tr><th>邀请码</th><th>创建时间</th><th>状态</th><th>操作</th></tr></thead>
                <tbody>
                  {data.invites.map(({ code, status, created }) => (
                    <tr key={code}>
                      <td><code>{code}</code></td><td>{formatDate(created)}</td>
                      <td>{{ unused: '未使用', used: '已注册', revoked: '已撤销' }[status]}</td>
                      <td className="fm-admin-actions">
                        {status === 'unused' && <>
                          <button type="button" onClick={() => changeInvite(code, 'used')}>模拟注册</button>
                          <button type="button" onClick={() => changeInvite(code, 'revoked')}>撤销</button>
                        </>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : <p>还没有邀请码。</p>}
          </section>
        )}

        {page === 'promos' && (
          <section className="fm-admin-card">
            <div className="fm-admin-toolbar">
              <span>{online ? '客户端重新打开或刷新后加载最新首页展示。' : '修改会同步到同浏览器的客户端首页。'}</span>
              <button type="button" className="fm-admin-primary" onClick={() => setEditing({ id: crypto.randomUUID(), type: 'ad', title: '', hidden: true })}>新增广告</button>
            </div>
            {editing && <PromoEditor key={editing.id} item={editing} saving={saving} onCancel={() => setEditing(null)} onSave={async (item) => {
              const next = promos.some((promo) => promo.id === item.id) ? promos.map((promo) => promo.id === item.id ? item : promo) : [...promos, item]
              if (await savePromos(next, '首页展示已保存')) setEditing(null)
            }} />}
            <div className="fm-admin-table"><table>
              <thead><tr><th>展示内容</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>
                {promos.map((item, index) => (
                  <tr key={item.id}>
                    <td><strong>{item.title}</strong><small>{item.subtitle}</small></td>
                    <td>{item.hidden ? '已下架' : '展示中'}</td>
                    <td className="fm-admin-actions">
                      <button type="button" onClick={() => setEditing(item)}>编辑</button>
                      <button type="button" disabled={saving} onClick={() => savePromos(promos.map((promo) => promo.id === item.id ? { ...promo, hidden: !promo.hidden } : promo), item.hidden ? '已上架展示' : '已下架展示')}>{item.hidden ? '上架' : '下架'}</button>
                      <button type="button" aria-label={'上移 ' + item.title} disabled={saving || index === 0} onClick={() => movePromo(index, -1)}><ArrowUp size={15} /></button>
                      <button type="button" aria-label={'下移 ' + item.title} disabled={saving || index === promos.length - 1} onClick={() => movePromo(index, 1)}><ArrowDown size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <button type="button" onClick={() => { if (window.confirm('恢复默认展示会覆盖当前编辑和排序。确定恢复吗？')) savePromos(DEFAULT_HOME_PROMOS, '已恢复默认展示') }}>恢复默认展示</button>
          </section>
        )}

        {page === 'features' && (
          <section className="fm-admin-card">
            <p>{online ? '客户端打开或刷新后加载最新设置。' : '开关会同步到同浏览器的客户端。'}</p>
            <div className="fm-admin-feature-groups">
              {FEATURE_GROUPS.map((group) => (
                <section key={group.label} aria-label={group.label} className="fm-admin-feature-group">
                  <h2>{group.label}</h2>
                  {group.items.map(({ id, label, parent }) => {
                    const requiresMessages = id === 'matchmakerVoice' || id === 'matchmakerVideo'
                    const parentOff = (parent && !enabled(parent)) || (requiresMessages && !features.messages)
                    return (
                      <div key={id} className="fm-admin-feature">
                        <div>
                          <strong>{label}</strong>
                          {parentOff && <small>上级功能已关闭</small>}
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-label={label}
                          aria-checked={features[id]}
                          disabled={saving || loading}
                          onClick={() => saveFeature(id, !features[id], label + (features[id] ? '已关闭' : '已开启'))}
                        >
                          {features[id] ? '已开启' : '已关闭'}
                        </button>
                      </div>
                    )
                  })}
                </section>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
