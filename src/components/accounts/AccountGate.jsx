import { useEffect, useState } from 'react'
import { ClientApp } from '../../ClientApp'
import '../admin/localAdmin.css'
import './accounts.css'

import { LocalAdmin } from '../admin/LocalAdmin'
import { accountApi as api } from '../../data/accountApi'

export function AccountGate() {
  const adminPage = new URLSearchParams(location.search).get('admin') === '1'
  const [session, setSession] = useState(null)
  const [register, setRegister] = useState(!adminPage)
  const [legacyEmail, setLegacyEmail] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const check = () => api('session').then(setSession).catch(() => setError('暂时无法连接账号服务。'))
  useEffect(() => {
    check()
    window.addEventListener('focus', check)
    return () => window.removeEventListener('focus', check)
  }, [])
  const user = session?.user
  const mode = adminPage && session?.setup ? 'setup' : register ? 'register' : 'login'
  const useEmail = adminPage || (mode === 'login' && legacyEmail)
  const handleAuth = async (event) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      setSession({ ...await api(mode, data), setup: false })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const logout = async () => {
    try {
      await api('logout', {})
      setSession({ user: null, setup: false })
      setError('')
    } catch {
      setError('退出失败，请稍后重试。')
    }
  }
  const top = <div className="fm-account-bar"><span>{user?.name}</span><button type="button" onClick={logout}>退出账号</button></div>
  if (adminPage && user?.role === 'admin') {
    return <div className="fm-account-surface fm-account-admin">{top}{error && <p role="alert">{error}</p>}<LocalAdmin online /></div>
  }
  if (!adminPage && user?.role === 'member') {
    return (
      <div className="fm-account-client">
        {top}
        {error && <p role="alert">{error}</p>}
        <p className="fm-account-demo">账号和首页配置已接入服务器。私信与直播仍为演示。</p>
        <div className="fm-account-app"><ClientApp key={user.id} account={user} /></div>
      </div>
    )
  }
  return (
    <main className="fm-account-surface fm-account-entry">
      <section className="fm-account-panel fm-admin-card">
        <h1>{adminPage ? 'FindMatch 管理台' : '注册 FindMatch'}</h1>
        {error && <p role="alert">{error}</p>}
        {!session ? <button onClick={check} type="button">{error ? '重试连接' : '连接账号服务…'}</button> : user ? (
          <>
            <p>{adminPage ? '请先退出普通账号，再登录管理台。' : '当前已登录管理员账号。'}</p>
            {user.role === 'admin' && <a href="?admin=1">打开管理台</a>}
            <button type="button" onClick={logout}>退出账号</button>
          </>
        ) : (
          <>
            <p>{mode === 'setup' ? '首次启动，请设置管理员账号。' : mode === 'register' ? '填写昵称、手机号和密码即可注册，暂时无需验证码。' : useEmail ? '使用邮箱和密码登录。' : '使用手机号和密码登录。'}</p>
            <form key={mode + (useEmail ? '-email' : '-phone')} className="fm-account-form" onSubmit={handleAuth}>
              {mode === 'register' && (
                <label>昵称<input name="name" autoComplete="nickname" required maxLength={30} /></label>
              )}
              {useEmail ? (
                <label>邮箱<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
              ) : (
                <label>手机号<input name="phone" type="tel" inputMode="numeric" autoComplete="username" pattern="1[3-9][0-9]{9}" required maxLength={11} placeholder="11 位中国大陆手机号" /></label>
              )}
              <label>密码（至少 10 个字符）<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={10} maxLength={128} /></label>
              <button disabled={busy} type="submit" className="fm-admin-primary">{busy ? '正在处理…' : { setup: '创建管理员', register: '注册并进入', login: '登录' }[mode]}</button>
            </form>
            {!adminPage && mode === 'login' && (
              <button type="button" onClick={() => { setLegacyEmail(!legacyEmail); setError('') }}>
                {legacyEmail ? '改用手机号登录' : '旧邮箱账号登录'}
              </button>
            )}
            {!adminPage && <button type="button" onClick={() => { setRegister(!register); setError('') }}>{register ? '已有账号，去登录' : '创建账号'}</button>}
          </>
        )}
      </section>
    </main>
  )
}
