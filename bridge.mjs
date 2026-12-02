// Tripo Studio MCP bridge.
//
// DSH's MCP client speaks plain Streamable HTTP and has no OAuth support, and it
// cannot use a proxy. This process:
//
//   1. exposes a loopback Streamable-HTTP endpoint (/mcp) that forwards to the
//      Tripo MCP server with a Bearer token, refreshing that token when needed;
//   2. owns the Tripo OAuth sign-in flow (authorization code + PKCE) on the
//      loopback callback port, so the dashboard can start and re-run it;
//   3. answers a small token-protected control API (/control/*) used by the
//      Host half of this bundle for status, sign-in, token refresh, sign-out,
//      the proxy setting and a probe of the forwarded endpoint.
//
// It is spawned and supervised by index.js.
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'

const PORT = Number(process.env.TRIPO_BRIDGE_PORT || 8791)
const LOGIN_PORT = Number(process.env.TRIPO_LOGIN_PORT || 8765)
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65_535) {
  console.error(`[tripo-bridge] invalid bridge port: ${process.env.TRIPO_BRIDGE_PORT}`)
  process.exit(1)
}
if (!Number.isInteger(LOGIN_PORT) || LOGIN_PORT < 1 || LOGIN_PORT > 65_535) {
  console.error(`[tripo-bridge] invalid login port: ${process.env.TRIPO_LOGIN_PORT}`)
  process.exit(1)
}

const UPSTREAM_TEXT = process.env.TRIPO_MCP_URL || 'https://msapi.tripo3d.ai/mcp'
let UPSTREAM
try {
  UPSTREAM = new URL(UPSTREAM_TEXT)
} catch {
  console.error(`[tripo-bridge] invalid MCP URL: ${UPSTREAM_TEXT}`)
  process.exit(1)
}
const BASE_PROXY = String(process.env.TRIPO_PROXY || '').trim()
const TOKEN_DIR = path.resolve(process.env.TRIPO_TOKEN_DIR || path.join(os.homedir(), '.dsh', 'tripo-mcp'))
const TOKEN_FILE = path.join(TOKEN_DIR, 'tokens.json')
const SETTINGS_FILE = path.join(TOKEN_DIR, 'settings.json')
const CONTROL_TOKEN = String(process.env.TRIPO_CONTROL_TOKEN || '')
const AS = String(process.env.TRIPO_AUTH_URL || 'https://oauth.tripo3d.ai')
const CLIENT_ID = String(process.env.TRIPO_CLIENT_ID || 'studio-codex')
const MAX_BODY = 32 * 1024 * 1024
const LOGIN_TIMEOUT_MS = 15 * 60 * 1000
const STARTED_AT = Date.now()
const REDIRECT_URI = `http://127.0.0.1:${LOGIN_PORT}/callback`
const SCOPES = [
  'openid',
  'offline_access',
  'asset:read',
  'asset:download',
  'asset:upload',
  'asset:create',
  'asset:edit',
  'task:read',
  'task:cancel',
].join(' ')

const FORWARD_HEADERS = ['accept', 'content-type', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id']

function log(message) {
  // stdout is parsed by the supervising plugin for the READY signal
  console.log(`[tripo-bridge] ${message}`)
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function readTokens() {
  return readJson(TOKEN_FILE)
}

function writeTokens(tokens) {
  fs.mkdirSync(TOKEN_DIR, { recursive: true })
  const tmp = `${TOKEN_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(tokens, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, TOKEN_FILE)
}

function writeSettings(settings) {
  fs.mkdirSync(TOKEN_DIR, { recursive: true })
  const tmp = `${SETTINGS_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, SETTINGS_FILE)
}

function settingsProxyValue() {
  const settings = readJson(SETTINGS_FILE)
  return settings && typeof settings.proxy === 'string' ? settings.proxy.trim() : null
}

/** The effective local HTTP proxy, or null for a direct connection. */
function currentProxy() {
  const fromSettings = settingsProxyValue()
  const raw = fromSettings === null ? BASE_PROXY : fromSettings
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url
  } catch {
    return null
  }
}

function proxySource() {
  if (settingsProxyValue() !== null) return 'settings'
  return BASE_PROXY ? 'config' : 'direct'
}

function proxyHref() {
  const proxy = currentProxy()
  return proxy === null ? null : proxy.href
}

function tokenExpired(tokens, skewMs = 120_000) {
  if (!tokens?.access_token) return true
  if (!tokens.expires_at) return false
  return Date.now() + skewMs >= tokens.expires_at
}

/** Single HTTPS request to an absolute URL, optionally tunnelled through an HTTP proxy. */
function upstreamRequest({ method, url, headers, body, timeoutMs = 120_000 }) {
  const target = new URL(url || UPSTREAM.href)
  const port = target.port || '443'
  const proxy = currentProxy()
  return new Promise((resolve, reject) => {
    const send = (socket) => {
      const req = https.request(
        {
          host: target.hostname,
          path: target.pathname + target.search,
          method,
          servername: target.hostname,
          headers,
          agent: false,
          ...(socket ? { socket } : {}),
        },
        resolve,
      )
      req.once('error', reject)
      req.setTimeout(timeoutMs, () => req.destroy(new Error('upstream timeout')))
      if (body) req.write(body)
      req.end()
    }

    if (!proxy) return send(null)

    const proxyProtocol = proxy.protocol === 'https:' ? https : http
    const proxyPort = proxy.port || (proxy.protocol === 'https:' ? '443' : '80')
    const connect = proxyProtocol.request({
      host: proxy.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: `${target.hostname}:${port}`,
      headers: { Host: `${target.hostname}:${port}` },
      timeout: timeoutMs,
    })
    connect.once('error', reject)
    connect.once('timeout', () => connect.destroy(new Error('proxy connect timeout')))
    connect.once('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy()
        return reject(new Error(`proxy CONNECT ${res.statusCode}`))
      }
      send(socket)
    })
    connect.end()
  })
}

async function collect(res) {
  let text = ''
  for await (const chunk of res) text += chunk
  return text
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// A local proxy occasionally resets a fresh TLS handshake; setup failures are
// safe to retry because no request bytes were written yet.
async function upstreamWithRetry(options, attempts = 3) {
  let lastError
  for (let index = 0; index < attempts; index++) {
    try {
      return await upstreamRequest(options)
    } catch (error) {
      lastError = error
      if (index < attempts - 1) {
        log(`upstream attempt ${index + 1} failed (${error.message}); retrying`)
        await sleep(400 * (index + 1))
      }
    }
  }
  throw lastError
}

let refreshing = null
let lastRefreshError = null

async function refreshToken(tokens) {
  if (refreshing) return refreshing
  refreshing = (async () => {
    if (!tokens?.refresh_token) throw new Error('没有可用的 refresh token，请重新授权')
    const form = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      client_id: CLIENT_ID,
    })
    try {
      const res = await upstreamWithRetry({
        method: 'POST',
        url: `${AS}/oauth2/token`,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(form.toString()),
        },
        body: form.toString(),
      })
      const text = await collect(res)
      if (res.statusCode >= 400) throw new Error(`token refresh ${res.statusCode}: ${text.slice(0, 300)}`)
      const json = JSON.parse(text)
      const next = {
        ...tokens,
        ...json,
        refresh_token: json.refresh_token || tokens.refresh_token,
        issued_at: Date.now(),
        expires_at: json.expires_in ? Date.now() + json.expires_in * 1000 : tokens.expires_at,
      }
      writeTokens(next)
      lastRefreshError = null
      log('access token refreshed')
      return next
    } catch (error) {
      lastRefreshError = error.message
      throw error
    }
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

// ── OAuth sign-in (authorization code + PKCE) ───────────────────────────────

const login = {
  state: 'idle',
  authorizeUrl: null,
  error: null,
  startedAt: null,
  finishedAt: null,
  redirectUri: REDIRECT_URI,
  server: null,
  timer: null,
  verifier: null,
  stateParam: null,
}

function loginView() {
  const { server: _server, timer: _timer, verifier: _verifier, stateParam: _stateParam, ...view } = login
  return view
}

function closeLoginServer() {
  if (login.timer) {
    clearTimeout(login.timer)
    login.timer = null
  }
  const server = login.server
  login.server = null
  if (server) {
    try {
      server.close()
    } catch {}
  }
}

function settleLogin(state, error) {
  login.state = state
  login.error = error || null
  login.finishedAt = Date.now()
  login.authorizeUrl = null
  login.verifier = null
  login.stateParam = null
  closeLoginServer()
}

function cancelLogin() {
  settleLogin('idle', null)
  login.startedAt = null
  login.finishedAt = null
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

function loginPage(title, message, ok) {
  const accent = ok ? '#2f9e6f' : '#c94b4b'
  const safeTitle = escapeHtml(title)
  const safeMessage = escapeHtml(message)
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    `<title>${safeTitle}</title></head>` +
    '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f5f7;' +
    'font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d2129">' +
    '<main style="max-width:30rem;padding:2.5rem 2rem;background:#fff;border-radius:16px;' +
    'box-shadow:0 12px 40px rgba(20,30,50,.12);text-align:center">' +
    `<div style="width:52px;height:52px;margin:0 auto 1rem;border-radius:14px;background:${accent};` +
    'display:grid;place-items:center;color:#fff;font-size:26px;font-weight:600">' +
    `${ok ? '✓' : '!'}</div>` +
    `<h1 style="font-size:1.35rem;margin:0 0 .6rem">${safeTitle}</h1>` +
    `<p style="margin:0 0 1.4rem;color:#4b5563">${safeMessage}</p>` +
    '<p style="margin:0;color:#8a929e;font-size:.9rem">Tripo 3D MCP · DeepSeek Harness plugin</p>' +
    '</main></body></html>'
  )
}

function sendHtml(response, status, title, message, ok) {
  const html = loginPage(title, message, ok)
  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(html),
  })
  response.end(html)
}

async function exchangeCode(code, verifier) {
  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    client_id: CLIENT_ID,
    code_verifier: verifier,
  })
  const res = await upstreamWithRetry({
    method: 'POST',
    url: `${AS}/oauth2/token`,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'Content-Length': Buffer.byteLength(form.toString()),
    },
    body: form.toString(),
  })
  const text = await collect(res)
  if (res.statusCode >= 400) throw new Error(`token exchange ${res.statusCode}: ${text.slice(0, 300)}`)
  const json = JSON.parse(text)
  const tokens = {
    ...json,
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: json.scope || SCOPES,
    issued_at: Date.now(),
    expires_at: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
  }
  writeTokens(tokens)
  lastRefreshError = null
  return tokens
}

function handleCallback(request, response, context) {
  const url = new URL(request.url, `http://127.0.0.1:${LOGIN_PORT}`)
  if (url.pathname === '/go') {
    response.writeHead(302, { Location: context.authorizeUrl })
    response.end()
    return
  }
  if (url.pathname !== '/callback') {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('not found')
    return
  }
  if (login.state !== 'pending' || login.verifier !== context.verifier) {
    sendHtml(response, 400, '此授权页已过期 / Authorization page expired', '请关闭此页，回到 DeepSeek Harness 重新点击「重新授权」。 / Close this page and click Re-authorize in DeepSeek Harness.', false)
    return
  }

  const error = url.searchParams.get('error')
  const code = url.searchParams.get('code')
  const gotState = url.searchParams.get('state')

  if (gotState !== context.stateParam) {
    // An older tab or a discarded attempt: answer it, but keep waiting for the real one.
    sendHtml(response, 400, '此授权页已过期 / Authorization page expired', '请关闭此页，使用最新打开的授权页完成登录。 / Close this page and use the newest authorization tab.', false)
    log('ignored callback: state mismatch')
    return
  }
  if (error) {
    const description = url.searchParams.get('error_description') || ''
    sendHtml(response, 400, '授权失败 / Authorization failed', `Tripo 授权服务返回了 ${error}。${description} / Tripo authorization returned ${error}. ${description}`, false)
    log(`login error: ${error}`)
    setTimeout(() => settleLogin('error', `${error}${description ? `: ${description}` : ''}`), 250)
    return
  }
  if (!code) {
    sendHtml(response, 400, '授权失败 / Authorization failed', '授权服务没有返回授权码，请重新点击「重新授权」。 / No authorization code was returned. Click Re-authorize again.', false)
    setTimeout(() => settleLogin('error', '授权服务没有返回授权码'), 250)
    return
  }

  log('authorization code received; exchanging it for tokens')
  exchangeCode(code, context.verifier)
    .then(() => {
      sendHtml(response, 200, '授权成功 / Authorization complete', 'Tripo Studio 账号已连接。可以关闭此页，回到 DeepSeek Harness 查看连接状态。 / Tripo Studio is connected. Close this page and return to DeepSeek Harness.', true)
      log('login success')
      setTimeout(() => settleLogin('success', null), 300)
    })
    .catch((error_) => {
      sendHtml(response, 500, '授权失败 / Authorization failed', '换取访问令牌失败，请回到 DeepSeek Harness 查看错误信息后重试。 / Token exchange failed. Return to DeepSeek Harness, check the error, and try again.', false)
      log(`token exchange failed: ${error_.message}`)
      setTimeout(() => settleLogin('error', error_.message), 300)
    })
}

async function startLogin() {
  if (login.state === 'pending' && login.authorizeUrl) {
    return { ok: true, login: loginView() }
  }
  closeLoginServer()

  const verifier = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  const stateParam = crypto.randomBytes(16).toString('hex')
  const authorizeUrl =
    `${AS}/oauth2/auth?` +
    new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      scope: SCOPES,
      state: stateParam,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString()

  const server = http.createServer((request, response) => {
    handleCallback(request, response, { authorizeUrl, verifier, stateParam })
  })

  const started = await new Promise((resolve) => {
    const onError = (error) => {
      server.removeListener('listening', onListening)
      resolve({ ok: false, error })
    }
    const onListening = () => {
      server.removeListener('error', onError)
      resolve({ ok: true })
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(LOGIN_PORT, '127.0.0.1')
  })

  if (!started.ok) {
    login.state = 'error'
    login.error =
      started.error?.code === 'EADDRINUSE'
        ? `授权回调端口 ${LOGIN_PORT} 已被占用。请关闭旧的 Tripo 登录进程或修改 loginPort 后重试。`
        : started.error?.message || '无法启动授权回调服务'
    login.finishedAt = Date.now()
    login.authorizeUrl = null
    log(`login listener failed: ${login.error}`)
    return { ok: false, login: loginView(), error: login.error }
  }

  Object.assign(login, {
    state: 'pending',
    authorizeUrl,
    verifier,
    stateParam,
    startedAt: Date.now(),
    finishedAt: null,
    error: null,
    server,
  })
  login.timer = setTimeout(() => {
    log('login timed out')
    settleLogin('error', '授权等待超时（15 分钟），请重新发起授权')
  }, LOGIN_TIMEOUT_MS)
  login.timer.unref?.()
  log(`login started: waiting for ${REDIRECT_URI}`)
  return { ok: true, login: loginView() }
}

// ── Status and control API ──────────────────────────────────────────────────

function authPayload(tokens = readTokens()) {
  return {
    signedIn: Boolean(tokens?.access_token),
    hasRefreshToken: Boolean(tokens?.refresh_token),
    expiresAt: Number.isFinite(tokens?.expires_at) ? tokens.expires_at : null,
    issuedAt: Number.isFinite(tokens?.issued_at) ? tokens.issued_at : null,
    expiresInMs: Number.isFinite(tokens?.expires_at) ? Math.max(0, tokens.expires_at - Date.now()) : null,
    expired: Number.isFinite(tokens?.expires_at) ? Date.now() >= tokens.expires_at : null,
    scope: typeof tokens?.scope === 'string' ? tokens.scope : null,
    tokenDir: TOKEN_DIR,
    tokenFile: TOKEN_FILE,
    refreshError: lastRefreshError,
  }
}

function statusPayload() {
  return {
    ok: true,
    service: 'tripo-mcp-bridge',
    bridge: {
      startedAt: STARTED_AT,
      pid: process.pid,
      port: PORT,
      loginPort: LOGIN_PORT,
      upstream: UPSTREAM.href,
      redirectUri: REDIRECT_URI,
      proxy: proxyHref(),
      proxySource: proxySource(),
      settingsFile: SETTINGS_FILE,
    },
    auth: authPayload(),
    login: loginView(),
  }
}

function sendJson(response, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': String(body.length),
  })
  response.end(body)
}

function controlAllowed(request) {
  if (request.headers.origin) return false
  if (!CONTROL_TOKEN) return true
  const supplied = request.headers['x-tripo-control']
  if (typeof supplied !== 'string') return false
  const left = Buffer.from(supplied)
  const right = Buffer.from(CONTROL_TOKEN)
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

function readBody(request, limit = 8192) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        request.destroy()
        resolve(undefined)
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        resolve(undefined)
      }
    })
    request.on('error', () => resolve(undefined))
  })
}

function normalizeProxy(value) {
  if (value === null || value === undefined) return ''
  const text = String(value).trim()
  if (text === '') return ''
  const url = new URL(text)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('代理地址必须使用 http:// 或 https://')
  if (!url.hostname) throw new Error('代理地址缺少主机名')
  return url.href.replace(/\/$/, '')
}

/** Best-effort RFC 7009 revocation; local deletion is authoritative. */
async function revokeToken(tokens) {
  if (!tokens?.access_token) return
  const form = new URLSearchParams({ token: tokens.access_token, client_id: CLIENT_ID })
  try {
    const res = await upstreamRequest({
      method: 'POST',
      url: `${AS}/oauth2/revoke`,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'Content-Length': Buffer.byteLength(form.toString()),
      },
      body: form.toString(),
      timeoutMs: 6_000,
    })
    await collect(res)
    log(`token revoked (HTTP ${res.statusCode})`)
  } catch (error) {
    log(`token revocation skipped: ${error.message}`)
  }
}

async function handleControl(request, response, url) {
  if (!controlAllowed(request)) {
    sendJson(response, 403, { ok: false, error: 'forbidden' })
    return
  }

  const method = request.method

  if (url.pathname === '/control/status' && method === 'GET') {
    sendJson(response, 200, statusPayload())
    return
  }

  if (url.pathname === '/control/login' && method === 'POST') {
    const result = await startLogin()
    sendJson(response, result.ok ? 200 : 502, { ok: result.ok, error: result.error, login: result.login, status: statusPayload() })
    return
  }

  if (url.pathname === '/control/login/cancel' && method === 'POST') {
    cancelLogin()
    sendJson(response, 200, { ok: true, status: statusPayload() })
    return
  }

  if (url.pathname === '/control/refresh' && method === 'POST') {
    try {
      const tokens = readTokens()
      if (!tokens) throw new Error('尚未登录 Tripo Studio')
      await refreshToken(tokens)
      sendJson(response, 200, { ok: true, status: statusPayload() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: statusPayload() })
    }
    return
  }

  if (url.pathname === '/control/logout' && method === 'POST') {
    cancelLogin()
    const tokens = readTokens()
    try {
      if (fs.existsSync(TOKEN_FILE)) fs.unlinkSync(TOKEN_FILE)
    } catch (error) {
      sendJson(response, 500, { ok: false, error: `删除本地令牌失败：${error.message}`, status: statusPayload() })
      return
    }
    lastRefreshError = null
    await revokeToken(tokens)
    sendJson(response, 200, { ok: true, status: statusPayload() })
    return
  }

  if (url.pathname === '/control/settings' && method === 'POST') {
    const body = await readBody(request)
    if (!body || typeof body.proxy !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 proxy 字段' })
      return
    }
    try {
      writeSettings({ proxy: normalizeProxy(body.proxy), updatedAt: Date.now() })
      sendJson(response, 200, { ok: true, status: statusPayload() })
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
    }
    return
  }

  sendJson(response, 404, { ok: false, error: 'not found' })
}

// ── MCP forwarding ─────────────────────────────────────────────────────────

async function forward(method, request, body) {
  const doRequest = async (token) => {
    const headers = { 'user-agent': 'dsh-tripo-bridge', authorization: `Bearer ${token}` }
    for (const name of FORWARD_HEADERS) {
      if (request.headers[name]) headers[name] = request.headers[name]
    }
    if (body) headers['content-length'] = Buffer.byteLength(body)
    return upstreamWithRetry({ method, url: UPSTREAM.href, headers, body })
  }

  let tokens = readTokens()
  if (!tokens) throw new Error(`no Tripo credentials at ${TOKEN_FILE}`)
  if (tokenExpired(tokens)) tokens = await refreshToken(tokens)

  let res = await doRequest(tokens.access_token)
  if (res.statusCode === 401) {
    log('upstream returned 401; refreshing token and retrying once')
    await collect(res)
    tokens = await refreshToken(tokens)
    res = await doRequest(tokens.access_token)
  }
  return res
}

const server = http.createServer(async (request, response) => {
  let url
  try {
    url = new URL(request.url, `http://127.0.0.1:${PORT}`)
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain' })
    response.end('bad request')
    return
  }

  if (url.pathname.startsWith('/control/')) {
    try {
      await handleControl(request, response, url)
    } catch (error) {
      log(`control error: ${error.message}`)
      if (!response.headersSent) sendJson(response, 500, { ok: false, error: error.message })
      else response.destroy()
    }
    return
  }

  if (!url.pathname.startsWith('/mcp')) {
    response.writeHead(404, { 'Content-Type': 'text/plain' })
    response.end('not found')
    return
  }

  const chunks = []
  let size = 0
  try {
    for await (const chunk of request) {
      size += chunk.length
      if (size > MAX_BODY) throw new Error('request body too large')
      chunks.push(chunk)
    }
  } catch (error) {
    response.writeHead(413, { 'Content-Type': 'text/plain' })
    response.end(error.message)
    return
  }
  const body = chunks.length ? Buffer.concat(chunks) : undefined

  try {
    const upstream = await forward(request.method, request, body)
    const headers = {}
    if (upstream.headers['content-type']) headers['content-type'] = upstream.headers['content-type']
    if (upstream.headers['mcp-session-id']) headers['mcp-session-id'] = upstream.headers['mcp-session-id']
    if (upstream.headers['cache-control']) headers['cache-control'] = upstream.headers['cache-control']
    response.writeHead(upstream.statusCode, headers)

    if (upstream.statusCode === 204 || request.method === 'HEAD') {
      upstream.resume()
      return response.end()
    }
    upstream.pipe(response)
    upstream.once('error', () => response.destroy())
    response.once('close', () => upstream.destroy())
  } catch (error) {
    log(`proxy error: ${error.message}`)
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ error: 'tripo_bridge_error', message: error.message }))
    } else {
      response.destroy()
    }
  }
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    log(`端口 ${PORT} 已被占用：可能已有一个 Tripo bridge 在运行。请关闭旧进程或修改端口。`)
  } else {
    log(`listen error: ${error.message}`)
  }
  process.exit(1)
})

server.listen(PORT, '127.0.0.1', () => {
  log(`listening on http://127.0.0.1:${PORT}/mcp -> ${UPSTREAM.href} (proxy: ${proxyHref() || 'direct'})`)
  const tokens = readTokens()
  log(tokens ? `credentials: ${TOKEN_FILE}` : `not signed in yet: ${TOKEN_FILE}`)
  console.log('READY')
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    closeLoginServer()
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 2000).unref()
  })
}
