import { FEATURES, normalizeFeatures } from '../src/data/localAdmin.js'
import { createHash, randomBytes, scrypt as deriveKey, timingSafeEqual } from 'node:crypto'
import { createReadStream, mkdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const scrypt = promisify(deriveKey)
const site = resolve(process.env.FINDMATCH_SITE_DIR ?? 'dist-registration')
const dbPath = resolve(process.env.FINDMATCH_DB ?? 'server-data/findmatch.sqlite')
const port = Number(process.env.PORT ?? 4180)
const origin = new URL(process.env.FINDMATCH_ORIGIN ?? `http://127.0.0.1:${port}`)
const local = origin.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)
if (!local && origin.protocol !== 'https:') throw new Error('Set FINDMATCH_ORIGIN to the HTTPS address.')
mkdirSync(dirname(dbPath), { recursive: true })
const db = new DatabaseSync(dbPath)
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, login_name TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', created INTEGER NOT NULL,
    blocked INTEGER NOT NULL DEFAULT 0
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_admin ON users(role) WHERE role = 'admin';
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id = 1), content TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY, content TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL,
    mime TEXT NOT NULL, content BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, scope TEXT NOT NULL, board TEXT,
    content TEXT NOT NULL, media_type TEXT, mime TEXT, attachment BLOB,
    created INTEGER NOT NULL, updated INTEGER
  );
  CREATE INDEX IF NOT EXISTS posts_scope_date ON posts(scope, created DESC);
  CREATE INDEX IF NOT EXISTS posts_owner_date ON posts(user_id, created DESC);
  CREATE TABLE IF NOT EXISTS attempts (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
`)

// Existing account rows retain their login name and password.
if (db.prepare("PRAGMA table_info(users)").all().some(({ name }) => name === 'email')) {
  db.exec('ALTER TABLE users RENAME COLUMN email TO login_name')
}

const PHONE_PATTERN = /^1[3-9]\d{9}$/

function failure(status, message) {
  return Object.assign(new Error(message), { status })
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex')
}

async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + (await scrypt(password, salt, 64)).toString('hex')
}

async function passwordMatches(password, saved) {
  const candidate = await passwordHash(password, saved?.split(':')[0] ?? 'invalid-account')
  return saved ? timingSafeEqual(Buffer.from(candidate), Buffer.from(saved)) : false
}

function credentials(data, requirePhone = false) {
  const loginName = typeof data.phone === 'string'
    ? data.phone.trim()
    : !requirePhone && typeof data.email === 'string' ? data.email.trim().toLowerCase() : ''
  const isPhone = PHONE_PATTERN.test(loginName)
  const isEmail = !requirePhone && loginName.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginName)
  if (requirePhone ? !isPhone : !isPhone && !isEmail) {
    throw failure(400, requirePhone ? '请输入 11 位中国大陆手机号。' : '请输入有效的手机号或邮箱。')
  }
  const { password } = data
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw failure(400, '密码长度需为 10 至 128 个字符。')
  }
  return { loginName, password }
}

const admin = () => db.prepare("SELECT id FROM users WHERE role = 'admin'").get()

function publicUser(user) {
  const contact = PHONE_PATTERN.test(user.login_name) ? { phone: user.login_name } : { email: user.login_name }
  return { id: user.id, ...contact, name: user.name, role: user.role, created: user.created, blocked: Boolean(user.blocked) }
}

function setCookie(res, token, age) {
  res.setHeader('Set-Cookie', `fm_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${local ? '' : '; Secure'}`)
}

function sessionUser(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)fm_session=([a-f0-9]{64})(?:;|$)/)?.[1]
  const user = token && db.prepare(`
    SELECT users.* FROM sessions JOIN users ON sessions.user_id = users.id
    WHERE token = ? AND expires > ? AND users.blocked = 0
  `).get(hash(token), Date.now())
  return { token, user }
}

function login(req, res, user) {
  const token = randomBytes(32).toString('hex')
  const age = 7 * 86400
  const now = Date.now()
  const previous = sessionUser(req).token
  if (previous) db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(previous))
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now)
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), user.id, now + age * 1000)
  setCookie(res, token, age)
  return { user: publicUser(user) }
}

function rateLimit(req, path) {
  const now = Date.now()
  const windowEnd = now + 15 * 60 * 1000
  const bucket = path + ':' + req.socket.remoteAddress
  db.prepare('DELETE FROM attempts WHERE until <= ?').run(now)
  const count = db.prepare('SELECT count FROM attempts WHERE bucket = ?').get(bucket)?.count ?? 0
  if (count >= 40) throw failure(429, '请求太频繁，请稍后再试。')
  db.prepare(`INSERT INTO attempts VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1`).run(bucket, windowEnd)
}

const MEDIA_LIMITS = {
  'image/jpeg': 10, 'image/png': 10, 'image/webp': 10, 'image/avif': 10, 'image/gif': 10,
  'video/mp4': 50, 'video/webm': 50, 'video/ogg': 50,
}

function settings() {
  const saved = db.prepare('SELECT content FROM settings WHERE id = 1').get()
  const value = saved ? JSON.parse(saved.content) : { promos: null }
  return { ...value, features: normalizeFeatures(value.features) }
}

function profileFor(id) {
  const saved = db.prepare('SELECT content FROM profiles WHERE user_id = ?').get(id)
  return saved ? JSON.parse(saved.content) : {}
}

function member(id) {
  const row = Number.isSafeInteger(id) && db.prepare("SELECT * FROM users WHERE id = ? AND role = 'member'").get(id)
  if (!row) throw failure(404, '用户不存在。')
  return row
}

async function readBody(req, limit) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw failure(413, '文件或请求内容过长。')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function jsonBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw failure(415, '请提交 JSON。')
  const body = await readBody(req, 262144)
  try {
    const data = JSON.parse(body.toString())
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error()
    return data
  } catch {
    throw failure(400, '请求格式有误。')
  }
}

const BOARD_IDS = new Set(['featured', 'topic', 'group', 'match'])
const PAGE_SIZE = 30

function postResult(row) {
  return {
    id: row.id, userId: row.user_id, author: row.author, scope: row.scope, board: row.board,
    content: row.content, mediaType: row.media_type ?? 'text', createdAt: row.created, updatedAt: row.updated,
    mediaUrl: row.media_type ? '/api/posts/media/' + row.id : null,
    stats: { like: 0, comment: 0 }, accent: '#3EB575',
  }
}

const postFields = `SELECT posts.id, posts.user_id, users.name AS author, posts.scope, posts.board,
  posts.content, posts.media_type, posts.created, posts.updated
  FROM posts JOIN users ON posts.user_id = users.id`

async function postInput(req) {
  const mime = req.headers['content-type'] ?? ''
  if (!mime.startsWith('multipart/form-data;')) return { ...(await jsonBody(req)), file: null }
  const buffer = await readBody(req, 51 * 1024 * 1024)
  let form
  try {
    form = await new Request('http://localhost', { method: 'POST', headers: { 'Content-Type': mime }, body: buffer }).formData()
  } catch {
    throw failure(400, '无法读取上传的动态。')
  }
  return {
    scope: form.get('scope'), board: form.get('board'), content: form.get('content'),
    file: form.get('file'), removeMedia: form.get('removeMedia') === 'true',
  }
}

async function validatePost(data, existing = null) {
  const content = typeof data.content === 'string' ? data.content.trim() : ''
  const scope = existing?.scope ?? data.scope
  const board = scope === 'feed' ? existing?.board ?? data.board : null
  if (!['feed', 'moment'].includes(scope) || (scope === 'feed' && !BOARD_IDS.has(board)) || content.length > 1000) {
    throw failure(400, '动态内容或发布位置有误。')
  }
  let attachment = existing?.attachment ?? null
  let mime = existing?.mime ?? null
  if (data.removeMedia === true) {
    attachment = null
    mime = null
  }
  if (data.file != null) {
    const { type, size } = data.file
    if (!Object.hasOwn(MEDIA_LIMITS, type) || typeof data.file.arrayBuffer !== 'function') {
      throw failure(415, '请选择支持的图片或视频格式。')
    }
    if (!size || size > MEDIA_LIMITS[type] * 1024 * 1024) throw failure(413, '文件为空或超过大小限制。')
    attachment = Buffer.from(await data.file.arrayBuffer())
    mime = type
  }
  if (!content && !attachment) throw failure(400, '请输入文字或选择照片、视频。')
  return { content, scope, board, attachment, mime, mediaType: mime?.split('/')[0] ?? null }
}

function serveMedia(req, res, item) {
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = Number(range?.[1] ?? 0)
  const end = Math.min(Number(range?.[2] || item.content.length - 1), item.content.length - 1)
  if (start > end) throw failure(416, '文件范围无效。')
  res.writeHead(range ? 206 : 200, {
    'Content-Type': item.mime,
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    ...(range ? { 'Content-Range': `bytes ${start}-${end}/${item.content.length}` } : {}),
  })
  res.end(item.content.subarray(start, end + 1))
}

async function handlePosts(req, res, path, user) {
  if (!user) throw failure(401, '请先登录。')
  const method = req.method
  const admin = user.role === 'admin'
  const mediaId = path.match(/^\/api\/posts\/media\/([a-f0-9]{32})$/)?.[1]
  if (method === 'GET' && mediaId) {
    const item = db.prepare(`SELECT mime, attachment AS content FROM posts
      WHERE id = ? AND attachment IS NOT NULL AND (? OR scope = 'feed' OR user_id = ?)`).get(mediaId, Number(admin), user.id)
    if (!item) throw failure(404, '媒体不存在。')
    serveMedia(req, res, item)
    return null
  }
  if (method === 'GET' && path === '/api/posts/feed') {
    if (!settings().features.feed) return { posts: [] }
    const query = db.prepare(postFields + " WHERE scope = 'feed' AND board = ? ORDER BY posts.created DESC LIMIT 75")
    return { posts: [...BOARD_IDS].flatMap((board) => query.all(board).map(postResult)) }
  }
  if (method === 'GET' && path === '/api/posts/mine') {
    return { posts: db.prepare(postFields + " WHERE user_id = ? AND scope = 'moment' ORDER BY posts.created DESC LIMIT 100").all(user.id).map(postResult) }
  }
  if (method === 'POST' && path === '/api/posts/create' && !admin) {
    rateLimit(req, path)
    const data = await validatePost(await postInput(req))
    const { feed, feedPublish, moments } = settings().features
    if (data.scope === 'feed' ? !feed || !feedPublish : !moments) throw failure(403, '当前发布功能已关闭。')
    if (!sessionUser(req).user) throw failure(401, '请重新登录后发布。')
    const id = randomBytes(16).toString('hex')
    db.prepare(`INSERT INTO posts (id,user_id,scope,board,content,media_type,mime,attachment,created)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(id, user.id, data.scope, data.board, data.content, data.mediaType, data.mime, data.attachment, Date.now())
    return { id }
  }
  if (method === 'POST' && path === '/api/posts/remove') {
    const { id } = await jsonBody(req)
    if (typeof id !== 'string') throw failure(400, '动态编号无效。')
    db.prepare("DELETE FROM posts WHERE id = ? AND user_id = ? AND scope = 'moment'").run(id, user.id)
    return {}
  }
  if (!admin) throw failure(403, '需要管理员权限。')
  if (method === 'GET' && path === '/api/admin/posts') {
    const params = new URL(req.url, origin).searchParams
    const page = Number(params.get('page') ?? 0)
    if (!Number.isSafeInteger(page) || page < 0 || page > 100000) throw failure(400, '页码无效。')
    const scope = params.get('scope') ?? ''
    const q = (params.get('q') ?? '').trim().slice(0, 100).toLowerCase()
    const where = ` WHERE (? = '' OR posts.scope = ?) AND
      (instr(lower(users.name), ?) > 0 OR instr(lower(users.login_name), ?) > 0 OR instr(lower(posts.content), ?) > 0)`
    const args = [scope, scope, q, q, q]
    const posts = db.prepare(postFields + where + ' ORDER BY posts.created DESC, posts.id DESC LIMIT ? OFFSET ?')
      .all(...args, PAGE_SIZE + 1, page * PAGE_SIZE)
    return { posts: posts.slice(0, PAGE_SIZE).map(postResult), hasNext: posts.length > PAGE_SIZE }
  }
  const edit = path.match(/^\/api\/admin\/posts\/([a-f0-9]{32})\/(edit|remove)$/)
  if (method === 'POST' && edit) {
    const [, id, operation] = edit
    if (operation === 'remove') {
      if (!db.prepare('DELETE FROM posts WHERE id = ?').run(id).changes) throw failure(404, '动态已不存在。')
      return {}
    }
    const body = await postInput(req)
    const previous = db.prepare('SELECT * FROM posts WHERE id = ?').get(id)
    if (!previous) throw failure(404, '动态已不存在。')
    const post = await validatePost(body, previous)
    const saved = db.prepare('UPDATE posts SET content = ?, media_type = ?, mime = ?, attachment = ?, updated = ? WHERE id = ?')
      .run(post.content, post.mediaType, post.mime, post.attachment, Date.now(), id)
    if (!saved.changes) throw failure(404, '动态已不存在。')
    return {}
  }
  throw failure(404, '接口不存在。')
}

async function api(req, res, path) {
  const { method } = req
  if (method !== 'GET' && method !== 'POST') throw failure(405, '请求方法不支持。')
  if (method === 'POST' && req.headers.origin !== origin.origin) throw failure(403, '请求来源不匹配。')
  const { user, token } = sessionUser(req)

  if (method === 'GET' && path === '/api/session') {
    return { user: user ? publicUser(user) : null, setup: local && !admin() }
  }
  if (method === 'POST' && path === '/api/logout') {
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(token))
    setCookie(res, '', 0)
    return {}
  }
  if (method === 'POST' && ['/api/login', '/api/register', '/api/setup'].includes(path)) {
    rateLimit(req, path)
    if (path === '/api/setup' && (!local || admin())) throw failure(403, '管理员初始化不可用。')
    const data = await jsonBody(req)
    const { loginName, password } = credentials(data, path === '/api/register')
    if (path === '/api/login') {
      const account = db.prepare('SELECT * FROM users WHERE login_name = ?').get(loginName)
      if (!(await passwordMatches(password, account?.password)) || account.blocked) {
        throw failure(401, '账号或密码有误，或账号无法登录。')
      }
      return login(req, res, account)
    }

    const role = path === '/api/setup' ? 'admin' : 'member'
    const name = role === 'admin' ? '管理员' : typeof data.name === 'string' ? data.name.trim() : ''
    if (!name || name.length > 30) throw failure(400, '请输入 1 至 30 字符的昵称。')
    const encoded = await passwordHash(password)
    db.exec('BEGIN IMMEDIATE')
    let account
    try {
      if (role === 'admin' && admin()) throw failure(403, '管理员已初始化。')
      if (db.prepare('SELECT id FROM users WHERE login_name = ?').get(loginName)) throw failure(409, PHONE_PATTERN.test(loginName) ? '该手机号已注册，请直接登录。' : '该邮箱已注册。')
      account = db.prepare('INSERT INTO users (login_name,name,password,role,created) VALUES (?,?,?,?,?) RETURNING *')
        .get(loginName, name, encoded, role, Date.now())
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return login(req, res, account)
  }

  if (path.startsWith('/api/posts/') || path === '/api/admin/posts' || path.startsWith('/api/admin/posts/')) {
    return handlePosts(req, res, path, user)
  }
  if (method === 'GET' && path === '/api/config') return settings()
  if (!path.startsWith('/api/admin/')) throw failure(404, '接口不存在。')
  if (user?.role !== 'admin') throw failure(403, '请用管理员账号登录。')
  if (method === 'GET' && path === '/api/admin/overview') {
    const users = db.prepare("SELECT * FROM users WHERE role = 'member' ORDER BY created DESC").all().map((row) => ({ ...publicUser(row), profile: profileFor(row.id) }))
    return { users, ...settings() }
  }
  if (method === 'POST' && path === '/api/admin/profile') {
    const { id, name, profile } = await jsonBody(req)
    member(id)
    if (typeof name !== 'string' || !name.trim() || name.length > 30 || !profile || typeof profile !== 'object') {
      throw failure(400, '资料格式有误。')
    }
    const fields = { city: 30, gender: 10, age: 3, education: 40, income: 40, bio: 400 }
    const clean = Object.fromEntries(Object.entries(fields).map(([key, limit]) => {
      const value = profile[key] ?? ''
      if (typeof value !== 'string' || value.length > limit) throw failure(400, '资料字段过长。')
      return [key, value.trim()]
    }))
    if (clean.age && (!/^\d+$/.test(clean.age) || Number(clean.age) < 18 || Number(clean.age) > 120)) {
      throw failure(400, '年龄需在 18 至 120 岁之间。')
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), id)
      db.prepare('INSERT OR REPLACE INTO profiles VALUES (?, ?)').run(id, JSON.stringify(clean))
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return {}
  }
  if (method === 'POST' && path === '/api/admin/settings') {
    const patch = await jsonBody(req)
    const next = settings()
    if (patch.promos !== undefined) {
      if (!Array.isArray(patch.promos) || patch.promos.length > 100 || patch.promos.some((item) =>
        !item || typeof item.id !== 'string' || typeof item.title !== 'string' || item.title.length > 100
        || (item.imageUrl && (typeof item.imageUrl !== 'string' || !/^https?:\/\//i.test(item.imageUrl))))) {
        throw failure(400, '首页展示数据有误。')
      }
      next.promos = patch.promos
    }
    if (patch.features !== undefined) {
      const allowed = new Set(FEATURES.map(({ id }) => id))
      if (!patch.features || typeof patch.features !== 'object' || Array.isArray(patch.features)
          || Object.entries(patch.features).some(([key, enabled]) => !allowed.has(key) || typeof enabled !== 'boolean')) {
        throw failure(400, '功能开关参数有误。')
      }
      next.features = { ...next.features, ...patch.features }
    }
    db.prepare('INSERT OR REPLACE INTO settings VALUES (1, ?)').run(JSON.stringify(next))
    return {}
  }
  const mediaPath = path.match(/^\/api\/admin\/media\/(\d+)(?:\/([a-f0-9-]+))?$/)
  if (mediaPath) {
    const [, account, asset] = mediaPath
    const id = member(Number(account)).id
    if (method === 'GET' && !asset) {
      return { media: db.prepare('SELECT id, name, mime FROM media WHERE user_id = ? ORDER BY rowid').all(id)
        .map((item) => ({ id: item.id, name: item.name, type: item.mime.split('/')[0], url: path + '/' + item.id })) }
    }
    if (method === 'GET') {
      const item = db.prepare('SELECT mime, content FROM media WHERE id = ? AND user_id = ?').get(asset, id)
      if (!item) throw failure(404, '文件不存在。')
      serveMedia(req, res, item)
      return null
    }
    const mime = req.headers['content-type']
    if (mime === 'application/json' && asset) {
      const { remove } = await jsonBody(req)
      if (remove !== true) throw failure(400, '无效的媒体操作。')
      db.prepare('DELETE FROM media WHERE id = ? AND user_id = ?').run(asset, id)
      return {}
    }
    if (!Object.hasOwn(MEDIA_LIMITS, mime)) throw failure(415, '不支持此媒体格式。')
    const contents = await readBody(req, MEDIA_LIMITS[mime] * 1024 * 1024)
    if (!contents.length) throw failure(400, '文件内容为空。')
    const name = decodeURIComponent(req.headers['x-file-name'] ?? '').slice(0, 240) || '上传文件'
    const existing = asset && db.prepare('SELECT id FROM media WHERE id = ? AND user_id = ?').get(asset, id)
    if (asset && !existing) throw failure(404, '要替换的文件不存在。')
    if (!asset && db.prepare('SELECT COUNT(*) AS total FROM media WHERE user_id = ?').get(id).total >= 20) {
      throw failure(400, '每位用户最多保存 20 个文件。')
    }
    const assetId = randomBytes(16).toString('hex')
    if (asset) db.prepare('UPDATE media SET id = ?, name = ?, mime = ?, content = ? WHERE id = ? AND user_id = ?').run(assetId, name, mime, contents, asset, id)
    else db.prepare('INSERT INTO media VALUES (?,?,?,?,?)').run(assetId, id, name, mime, contents)
    return {}
  }
  if (method === 'POST' && path === '/api/admin/block') {
    const { id, blocked } = await jsonBody(req)
    if (!Number.isSafeInteger(id) || typeof blocked !== 'boolean') throw failure(400, '账号参数有误。')
    const changed = db.prepare("UPDATE users SET blocked = ? WHERE id = ? AND role = 'member'").run(Number(blocked), id)
    if (!changed.changes) throw failure(404, '账号不存在。')
    if (blocked) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id)
    return {}
  }
  throw failure(404, '接口不存在。')
}

if (!admin() && !local) {
  const { loginName, password } = credentials({ email: process.env.FINDMATCH_ADMIN_EMAIL, password: process.env.FINDMATCH_ADMIN_PASSWORD })
  db.prepare("INSERT INTO users (login_name,name,password,role,created) VALUES (?,?,?,'admin',?)")
    .run(loginName, '管理员', await passwordHash(password), Date.now())
}

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' }
createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  try {
    const path = new URL(req.url, origin).pathname
    if (path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      const result = await api(req, res, path)
      if (!res.writableEnded) res.end(JSON.stringify(result))
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw failure(405, '请求方法不支持。')
    const file = resolve(site, '.' + (path === '/' ? '/index.html' : decodeURIComponent(path)))
    if (!file.startsWith(site + sep)) throw failure(404, '页面不存在。')
    let size
    try {
      const info = statSync(file)
      if (!info.isFile()) throw Error()
      size = info.size
    } catch {
      throw failure(404, '页面不存在。')
    }
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Length': size })
    if (req.method === 'HEAD') res.end()
    else createReadStream(file).on('error', () => res.destroy()).pipe(res)
  } catch (error) {
    if (!error.status) console.error(error.message)
    if (!res.headersSent) {
      res.writeHead(error.status ?? 500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ error: error.status ? error.message : '服务暂时不可用。' }))
    } else res.destroy()
  }
}).listen(port, '127.0.0.1', () => console.log(`FindMatch accounts: ${origin.origin}/`))
