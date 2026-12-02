import { useEffect, useState } from 'react'
import { accountApi } from '../../data/accountApi'
import { HOME_FEED_BOARDS } from '../../data/homeFeed'
import { POST_FILE_TYPES, savePost } from '../../data/posts'

function Media({ post }) {
  if (post.mediaType === 'video') {
    return <video key={post.updatedAt} src={post.mediaUrl} controls preload="metadata" playsInline aria-label="动态视频" />
  }
  if (post.mediaType === 'image') {
    return <img key={post.updatedAt} src={post.mediaUrl} alt="动态图片" loading="lazy" />
  }
  return null
}

function PostEditor({ post, busy, onSave, onCancel }) {
  const [content, setContent] = useState(post.content)
  const [file, setFile] = useState(null)
  const [removeMedia, setRemoveMedia] = useState(false)
  const canSave = Boolean(content.trim() || file || (post.mediaUrl && !removeMedia))
  return (
    <form className="fm-admin-editor fm-admin-post-editor" onSubmit={(event) => {
      event.preventDefault()
      if (!busy && canSave) onSave({ content, file, removeMedia })
    }}>
      <h3>编辑动态</h3>
      <label>文字内容<textarea value={content} maxLength={1000} rows={4} onChange={(event) => setContent(event.target.value)} /></label>
      <label>{post.mediaUrl ? '替换图片或视频' : '添加图片或视频'}
        <input type="file" accept={POST_FILE_TYPES} onChange={(event) => {
          const selected = event.target.files?.[0] ?? null
          setFile(selected)
          if (selected) setRemoveMedia(false)
        }} />
      </label>
      {post.mediaUrl && <label className="fm-admin-post-checkbox"><input type="checkbox" disabled={Boolean(file)} checked={removeMedia} onChange={(event) => setRemoveMedia(event.target.checked)} />移除原附件</label>}
      <div className="fm-admin-actions">
        <button type="submit" disabled={busy || !canSave} className="fm-admin-primary">保存动态</button>
        <button type="button" disabled={busy} onClick={onCancel}>取消</button>
      </div>
    </form>
  )
}

export function PostsAdmin() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState({ q: '', scope: '', page: 0 })
  const [result, setResult] = useState(null)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const requestPath = 'admin/posts?' + new URLSearchParams(filter)
  useEffect(() => {
    let active = true
    setError('')
    setResult(null)
    accountApi(requestPath).then((data) => {
      if (active) setResult(data)
    }).catch((err) => {
      if (active) setError(err.message)
    })
    return () => { active = false }
  }, [requestPath, revision])

  const change = async (post, payload) => {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const path = 'admin/posts/' + post.id
      if (payload) await savePost(path + '/edit', payload)
      else await accountApi(path + '/remove', {})
      setEditing(null)
      setNotice(payload ? '动态已更新' : '动态已删除')
      if (!payload && filter.page > 0 && result?.posts.length === 1 && !result.hasNext) {
        setFilter((current) => ({ ...current, page: current.page - 1 }))
      } else setRevision((current) => current + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="fm-admin-card" aria-label="动态管理">
      <form className="fm-admin-toolbar" onSubmit={(event) => {
        event.preventDefault()
        setEditing(null)
        setFilter((current) => ({ ...current, q: query.trim(), page: 0 }))
        setRevision((current) => current + 1)
      }}>
        <div className="fm-admin-actions">
          <input aria-label="搜索动态" placeholder="搜索昵称、手机号或内容" maxLength={100} value={query} onChange={(event) => setQuery(event.target.value)} />
          <button type="submit" disabled={busy}>搜索</button>
        </div>
        <select aria-label="动态来源" disabled={busy} value={filter.scope} onChange={(event) => {
          setEditing(null)
          setFilter((current) => ({ ...current, scope: event.target.value, page: 0 }))
        }}>
          <option value="">全部来源</option>
          <option value="feed">交流广场</option>
          <option value="moment">个人动态</option>
        </select>
        <button type="button" disabled={busy} onClick={() => setRevision((current) => current + 1)}>刷新动态</button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!error && !result && <p>正在读取动态…</p>}
      {result && !result.posts.length && <p>没有找到动态。</p>}
      <div className="fm-admin-posts">
        {result?.posts.map((post) => {
          const board = HOME_FEED_BOARDS.find((item) => item.id === post.board)
          return (
            <article key={post.id} className="fm-admin-post">
              <header><strong>{post.author}</strong><small>用户 #{post.userId} · {post.scope === 'feed' ? '交流广场 / ' + (board?.label ?? '') : '个人动态'}</small></header>
              <small>{new Date(post.createdAt).toLocaleString('zh-CN')}{post.updatedAt ? ' · 已编辑' : ''}</small>
              {post.content && <p>{post.content}</p>}
              <Media post={post} />
              <div className="fm-admin-actions">
                <button type="button" disabled={busy} onClick={() => setEditing(post.id)}>编辑</button>
                <button type="button" disabled={busy} onClick={() => {
                  if (window.confirm('删除这条动态及附件？删除后将从客户端移除。')) change(post)
                }}>删除</button>
              </div>
              {editing === post.id && <PostEditor key={post.id} post={post} busy={busy} onSave={(payload) => change(post, payload)} onCancel={() => setEditing(null)} />}
            </article>
          )
        })}
      </div>
      {result && (filter.page > 0 || result.hasNext) && (
        <div className="fm-admin-actions">
          <button type="button" disabled={busy || filter.page === 0} onClick={() => { setEditing(null); setFilter({ ...filter, page: filter.page - 1 }) }}>上一页</button>
          <span>第 {filter.page + 1} 页</span>
          <button type="button" disabled={busy || !result.hasNext} onClick={() => { setEditing(null); setFilter({ ...filter, page: filter.page + 1 }) }}>下一页</button>
        </div>
      )}
    </section>
  )
}
