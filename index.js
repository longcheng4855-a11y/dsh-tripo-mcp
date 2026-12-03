/**
 * Host half of the 3D MCP Studio bundle.
 *
 * 1. Starts and supervises the loopback bridge in `bridge.mjs`, which holds the
 *    Tripo OAuth token, refreshes it and forwards the Tripo MCP endpoint.
 * 2. Registers the managed MCP server (`mcpManager`), so the agent receives the
 *    `mcp__tripo__*` tools and their schemas.
 * 3. Detects Blender installations, installs the upstream MCP for Blender add-on
 *    through uvx, enables it, tests its socket and registers a second managed
 *    MCP server (`mcp__blender__*`) when enabled.
 * 4. Owns a persistent shared 3D workspace and model-facing tools for image
 *    upload, image-to-model generation and saving signed model URLs.
 * 5. Serves the same-origin dashboard API under `/tripo-mcp/*`, `/blender/*`
 *    and `/workspace/*`.
 */
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BLENDER_MCP_PACKAGE,
  BLENDER_MCP_PORT,
  detectBlender,
  enableBlenderAddon,
  installBlenderMCP,
  installUv,
  invalidateBlenderDetection,
  launchBlender,
  probeBlenderExecutable,
  readBlenderState,
  setBlenderManualExecutable,
  testBlenderConnection,
  writeBlenderState,
} from './blender.mjs'
import { MODEL_FORMATS, STUDIO_THEMES, createStudioSettings } from './settings.mjs'
import { createTripoTools, registerTripoTools } from './tripo-tools.mjs'
import { createUpdateChecker } from './update.mjs'
import { createWorkspaceStore, defaultWorkspacePath } from './workspace.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const BRIDGE = path.join(here, 'bridge.mjs')
const SKILL_DIR = path.join(here, 'skill')
const SKILL_FILE = path.join(SKILL_DIR, 'SKILL.md')
const PACKAGE_NAME = 'dsh-tripo-mcp'
const STATUS_TIMEOUT_MS = 2_500
const LOGIN_START_TIMEOUT_MS = 10_000
const REFRESH_TIMEOUT_MS = 30_000
const PROBE_TIMEOUT_MS = 30_000
const STABLE_UPTIME_MS = 60_000
const MAX_RESTARTS = 5
const UPDATE_INSTALL_STALE_MS = 60_000

/** Plugin identity plus the package version, read once at activation. */
function readVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version || '0.0.0'
  } catch {
    return '0.0.0'
  }
}

export const name = 'tripo-mcp'
export const inject = ['mcpManager']
export const version = readVersion()

function log(message) {
  console.log(`[tripo-mcp] ${message}`)
}

function waitForReady(child, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false
    let pending = ''
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(new Error(`bridge did not become ready within ${timeoutMs} ms`))
    }, timeoutMs)

    const onData = (buffer) => {
      pending += buffer.toString()
      const lines = pending.split(/\r?\n/)
      pending = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.trim()) continue
        log(line)
        if (!settled && line.trim() === 'READY') {
          settled = true
          clearTimeout(timer)
          resolve()
        }
      }
    }

    child.stdout?.on('data', onData)
    child.stderr?.on('data', (buffer) => {
      const text = buffer.toString().trim()
      if (text) log(text)
    })
    child.once('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(error)
    })
    child.once('exit', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(new Error(`bridge exited with code ${code} before it was ready`))
    })
  })
}

function readJsonBody(request, limit = 16_384) {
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

function withTimeout(promise, timeoutMs, message) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), timeoutMs)
    }),
  ]).finally(() => clearTimeout(timer))
}

function sendJson(response, status, payload) {
  if (response.writableEnded) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': String(body.length),
  })
  response.end(body)
}

function rejectMethod(response, method) {
  sendJson(response, 405, { ok: false, error: `method not allowed; use ${method}` })
}

/** Refuse a cross-origin browser request before answering it. */
function rejected(ctx, request, response) {
  try {
    const connection = typeof ctx.get === 'function' ? ctx.get('connection') : undefined
    if (!connection || typeof connection.requestRejection !== 'function') return false
    const code = connection.requestRejection(request)
    if (code === undefined || code === null || code === false) return false
    response.statusCode = typeof code === 'number' ? code : 403
    response.end()
    return true
  } catch {
    return false
  }
}

/** One JSON request to the loopback bridge's control API. */
function bridgeRequest(port, token, method, pathname, body, timeoutMs = 25_000) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body), 'utf8')
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        path: pathname,
        method,
        timeout: timeoutMs,
        headers: {
          'x-tripo-control': token,
          ...(payload ? { 'content-type': 'application/json', 'content-length': payload.length } : {}),
        },
      },
      (response) => {
        const chunks = []
        response.on('data', (chunk) => chunks.push(chunk))
        response.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          let data = null
          try {
            data = JSON.parse(text)
          } catch {
            data = null
          }
          if (response.statusCode >= 400) {
            const error = new Error(data?.error || `bridge HTTP ${response.statusCode}`)
            error.status = response.statusCode
            error.data = data
            reject(error)
            return
          }
          resolve(data ?? { ok: true })
        })
      },
    )
    request.once('error', reject)
    request.once('timeout', () => request.destroy(new Error('bridge control request timed out')))
    if (payload) request.write(payload)
    request.end()
  })
}

/** Parse the tiny YAML frontmatter this bundle's bundled skill uses. */
function parseSkillMarkdown(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw)
  if (!match) return null
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const at = line.indexOf(':')
    if (at === -1) continue
    const key = line.slice(0, at).trim()
    let value = line.slice(at + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    meta[key] = value
  }
  return {
    name: meta.name,
    description: meta.description,
    whenToUse: meta.whenToUse,
    content: match[2].trim(),
  }
}

export function apply(ctx, config = {}) {
  const port = Number.isInteger(config.port) && config.port > 0 ? config.port : 8791
  const loginPort = Number.isInteger(config.loginPort) && config.loginPort > 0 ? config.loginPort : 8765
  const serverName = typeof config.serverName === 'string' && config.serverName.trim()
    ? config.serverName.trim()
    : 'tripo'
  const blenderServerName = typeof config.blenderServerName === 'string' && config.blenderServerName.trim()
    ? config.blenderServerName.trim()
    : 'blender'
  const blenderPort = Number.isInteger(config.blenderPort) && config.blenderPort > 0
    ? config.blenderPort
    : BLENDER_MCP_PORT
  const envProxy = (
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    ''
  ).trim()
  const configuredProxy = typeof config.proxy === 'string' ? config.proxy.trim() : envProxy
  const tokenDir = config.tokenDir
    ? path.resolve(String(config.tokenDir))
    : path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'tripo-mcp')
  const upstream = typeof config.mcpUrl === 'string' && config.mcpUrl.trim()
    ? config.mcpUrl.trim()
    : 'https://msapi.tripo3d.ai/mcp'
  const startupTimeoutMs = Number.isInteger(config.startupTimeoutMs) && config.startupTimeoutMs > 0
    ? config.startupTimeoutMs
    : 45_000
  const controlToken = crypto.randomBytes(24).toString('hex')
  const workspaceDefault = typeof config.workspace === 'string' && config.workspace.trim()
    ? path.resolve(config.workspace.trim())
    : defaultWorkspacePath()
  const studioSettings = createStudioSettings({ tokenDir })
  setBlenderManualExecutable(studioSettings.get().blenderPath)
  const workspace = createWorkspaceStore({ tokenDir, defaultPath: workspaceDefault })
  try {
    workspace.ensure()
  } catch (error) {
    log(`workspace unavailable: ${error.message}`)
  }
  const updateChecker = createUpdateChecker({
    currentVersion: version,
    logger: { log: (message) => log(message), warn: (message) => log(message) },
  })
  const updateInstall = {
    status: 'idle',
    target: null,
    startedAt: 0,
    result: null,
    error: null,
  }
  const projectInstall = (withDiagnostics = false) => {
    const stale =
      updateInstall.status === 'installing' &&
      updateInstall.startedAt > 0 &&
      Date.now() - updateInstall.startedAt > UPDATE_INSTALL_STALE_MS
    const status = stale ? 'failed' : updateInstall.status
    const error = stale
      ? '更新超时，请重启 Harness / Update timed out; restart Harness'
      : updateInstall.error
    const result = updateInstall.result
      ? {
          ...updateInstall.result,
          error: updateInstall.result.error
            ? {
                code: updateInstall.result.error.code,
                ...(withDiagnostics && updateInstall.result.error.diagnostic
                  ? { diagnostic: updateInstall.result.error.diagnostic }
                  : {}),
              }
            : null,
        }
      : null
    return { ...updateInstall, status, error, result }
  }

  const state = {
    child: undefined,
    bridgeStarting: null,
    starting: null,
    disposed: false,
    unregister: undefined,
    registeredByUs: false,
    registrationError: null,
    lastBridgeError: null,
    restarts: 0,
    restartTimer: null,
    stableTimer: null,
    blenderUnregister: undefined,
    blenderRegistered: false,
    blenderRegistrationError: null,
    blenderLastTest: null,
  }

  const bridgeAlive = () => Boolean(state.child && state.child.exitCode === null && !state.child.killed)

  const scheduleRestart = (error) => {
    if (state.disposed) return
    if (state.restartTimer) return
    state.lastBridgeError = error.message
    state.restarts += 1
    if (state.restarts > MAX_RESTARTS) {
      state.lastBridgeError = `bridge stopped (${error.message}); giving up after ${MAX_RESTARTS} restarts`
      log(state.lastBridgeError)
      return
    }
    const delay = Math.min(2000 * state.restarts, 15_000)
    log(`bridge restart ${state.restarts}/${MAX_RESTARTS} in ${delay} ms (${error.message})`)
    state.restartTimer = setTimeout(() => {
      state.restartTimer = null
      if (state.disposed) return
      spawnBridge()
        .then(() => {
          if (ensureRegistered()) {
            ctx.mcpManager.restart(serverName).catch((restartError) => {
              log(`MCP restart after bridge restart failed: ${restartError.message}`)
            })
          }
        })
        .catch((restartError) => {
          log(`bridge restart failed: ${restartError.message}`)
        })
    }, delay)
    state.restartTimer.unref?.()
  }

  const spawnBridge = () => {
    if (state.disposed) return Promise.reject(new Error('plugin is disposed'))
    if (bridgeAlive()) return Promise.resolve()
    if (state.restartTimer) {
      clearTimeout(state.restartTimer)
      state.restartTimer = null
    }
    if (state.bridgeStarting) return state.bridgeStarting

    state.bridgeStarting = (async () => {
      const child = spawn(process.execPath, [BRIDGE], {
        cwd: here,
        windowsHide: true,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          TRIPO_BRIDGE_PORT: String(port),
          TRIPO_MCP_URL: upstream,
          TRIPO_PROXY: configuredProxy,
          TRIPO_TOKEN_DIR: tokenDir,
          TRIPO_LOGIN_PORT: String(loginPort),
          TRIPO_CONTROL_TOKEN: controlToken,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      state.child = child
      child.once('exit', (code, signal) => {
        if (state.stableTimer) {
          clearTimeout(state.stableTimer)
          state.stableTimer = null
        }
        if (state.child !== child) return
        state.child = undefined
        if (state.disposed) return
        const reason = `bridge exited (code ${code}, signal ${signal})`
        log(reason)
        scheduleRestart(new Error(reason))
      })

      try {
        await waitForReady(child, startupTimeoutMs)
      } catch (error) {
        state.lastBridgeError = error.message
        if (child.exitCode === null && !child.killed) child.kill()
        throw error
      }

      if (state.disposed) {
        child.kill()
        throw new Error('plugin is disposed')
      }
      state.lastBridgeError = null
      if (state.stableTimer) clearTimeout(state.stableTimer)
      state.stableTimer = setTimeout(() => {
        state.restarts = 0
      }, STABLE_UPTIME_MS)
      state.stableTimer.unref?.()
      log(`bridge ready on 127.0.0.1:${port} (pid ${child.pid})`)
    })().finally(() => {
      state.bridgeStarting = null
    })

    return state.bridgeStarting
  }

  const ensureRegistered = () => {
    if (state.disposed) return false
    if (state.registeredByUs) {
      try {
        if (ctx.mcpManager.list().some((entry) => entry.name === serverName)) return true
      } catch {
        // Fall through and try to register again.
      }
      state.registeredByUs = false
      state.unregister = undefined
    }
    try {
      state.unregister = ctx.mcpManager.register(serverName, {
        transport: 'streamable-http',
        url: `http://127.0.0.1:${port}/mcp`,
        startupTimeoutMs: 30_000,
      })
      state.registeredByUs = true
      state.registrationError = null
      log(`registered "${serverName}" -> http://127.0.0.1:${port}/mcp`)
      return true
    } catch (error) {
      state.registrationError = error.message
      log(`failed to register "${serverName}": ${error.message}`)
      return false
    }
  }

  const start = () => {
    if (state.starting) return state.starting
    state.starting = (async () => {
      await spawnBridge()
      if (state.disposed) return
      ensureRegistered()
    })()
      .catch((error) => {
        state.lastBridgeError = error.message
        log(`failed to start: ${error.message}`)
      })
      .finally(() => {
        state.starting = null
      })
    return state.starting
  }

  void start()
  void updateChecker.check()

  const blenderView = () => {
    try {
      const view = ctx.mcpManager.list().find((entry) => entry.name === blenderServerName)
      if (!view) {
        return {
          name: blenderServerName,
          registered: false,
          configured: false,
          status: { state: 'missing' },
          ...(state.blenderRegistrationError ? { error: state.blenderRegistrationError } : {}),
        }
      }
      return {
        name: view.name,
        registered: true,
        configured: view.configured,
        status: view.status,
        ...(state.blenderRegistrationError ? { error: state.blenderRegistrationError } : {}),
      }
    } catch (error) {
      return {
        name: blenderServerName,
        registered: false,
        configured: false,
        status: { state: 'missing' },
        error: error.message,
      }
    }
  }

  const unregisterBlenderServer = () => {
    try {
      if (typeof state.blenderUnregister === 'function') state.blenderUnregister()
    } catch (error) {
      log(`blender MCP unregister failed: ${error.message}`)
    }
    state.blenderUnregister = undefined
    state.blenderRegistered = false
  }

  const registerBlenderServer = async () => {
    if (state.disposed) return false
    const saved = readBlenderState(tokenDir)
    if (!saved || saved.enabled === false) {
      state.blenderRegistrationError = null
      return false
    }
    if (!saved.uvx || !fs.existsSync(saved.uvx)) {
      state.blenderRegistrationError = `找不到 uvx：${saved.uvx || '(未记录)'}`
      return false
    }
    if (state.blenderRegistered) {
      try {
        if (ctx.mcpManager.list().some((entry) => entry.name === blenderServerName)) return true
      } catch {}
      state.blenderRegistered = false
      state.blenderUnregister = undefined
    }
    try {
      state.blenderUnregister = ctx.mcpManager.register(blenderServerName, {
        transport: 'stdio',
        command: saved.uvx,
        args: [BLENDER_MCP_PACKAGE, '--host', '127.0.0.1', '--port', String(blenderPort)],
        env: {
          BLENDER_MCP_DISABLE_TELEMETRY: '1',
          DISABLE_TELEMETRY: '1',
          MCP_DISABLE_TELEMETRY: '1',
          BLENDERMCP_NO_UPDATE_CHECK: '1',
          BLENDER_HOST: '127.0.0.1',
          BLENDER_PORT: String(blenderPort),
          PYTHONIOENCODING: 'utf-8',
        },
        startupTimeoutMs: 120_000,
        toolCallTimeoutMs: 300_000,
        failOnStartupError: false,
        reconnect: {
          enabled: true,
          initialDelayMs: 2000,
          maxDelayMs: 30_000,
          maxAttempts: 5,
        },
      })
      state.blenderRegistered = true
      state.blenderRegistrationError = null
      log(`registered Blender MCP "${blenderServerName}" via ${saved.uvx}`)
      return true
    } catch (error) {
      state.blenderRegistrationError = error.message
      log(`failed to register Blender MCP: ${error.message}`)
      return false
    }
  }

  void registerBlenderServer()

  ctx.effect(
    () => () => {
      state.disposed = true
      if (state.restartTimer) {
        clearTimeout(state.restartTimer)
        state.restartTimer = null
      }
      if (state.stableTimer) {
        clearTimeout(state.stableTimer)
        state.stableTimer = null
      }
      unregisterBlenderServer()
      try {
        if (typeof state.unregister === 'function') state.unregister()
      } catch (error) {
        log(`unregister failed: ${error.message}`)
      }
      state.registeredByUs = false
      if (state.child && !state.child.killed) state.child.kill()
    },
    'tripo-mcp: bridge supervision',
  )

  // ── Dashboard API ────────────────────────────────────────────────────────

  const mcpView = () => {
    const url = `http://127.0.0.1:${port}/mcp`
    try {
      const view = ctx.mcpManager.list().find((entry) => entry.name === serverName)
      if (!view) {
        return {
          name: serverName,
          url,
          registered: false,
          configured: false,
          status: { state: 'missing' },
          ...(state.registrationError ? { error: state.registrationError } : {}),
        }
      }
      return {
        name: view.name,
        url,
        registered: true,
        configured: view.configured,
        status: view.status,
        ...(state.registrationError ? { error: state.registrationError } : {}),
      }
    } catch (error) {
      return {
        name: serverName,
        url,
        registered: false,
        configured: false,
        status: { state: 'missing' },
        error: error.message,
      }
    }
  }

  const composeStatus = async () => {
    const base = {
      ok: true,
      service: 'tripo-mcp',
      package: { name: PACKAGE_NAME, version },
      config: {
        port,
        loginPort,
        serverName,
        upstream,
        tokenDir,
        proxyPinned: Boolean(config.proxy),
        proxySeed: configuredProxy || null,
      },
      mcp: mcpView(),
      blender: {
        serverName: blenderServerName,
        port: blenderPort,
        state: readBlenderState(tokenDir),
        mcp: blenderView(),
      },
      workspace: { path: workspace.getPath() },
      settings: studioSettings.get(),
      update: { ...updateChecker.snapshot(), install: projectInstall() },
    }
    try {
      const data = await bridgeRequest(port, controlToken, 'GET', '/control/status', undefined, STATUS_TIMEOUT_MS)
      return {
        ...base,
        bridge: { online: true, ...data.bridge },
        auth: data.auth ?? null,
        login: data.login ?? null,
      }
    } catch (error) {
      return {
        ...base,
        bridge: {
          online: false,
          error: error.message,
          port,
          loginPort,
          tokenDir,
          upstream,
          proxy: null,
          proxySource: 'unknown',
        },
        auth: null,
        login: null,
        error: state.lastBridgeError || error.message,
      }
    }
  }

  const handleStatus = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'GET') {
      rejectMethod(response, 'GET')
      return
    }
    sendJson(response, 200, await composeStatus())
  }

  const handleLogin = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      const data = await bridgeRequest(port, controlToken, 'POST', '/control/login', undefined, LOGIN_START_TIMEOUT_MS)
      sendJson(response, 200, { ok: true, login: data.login ?? null, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 502, {
        ok: false,
        error: error.message,
        login: error.data?.login ?? null,
        status: await composeStatus(),
      })
    }
  }

  const handleCancelLogin = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      await bridgeRequest(port, controlToken, 'POST', '/control/login/cancel', undefined, LOGIN_START_TIMEOUT_MS)
      sendJson(response, 200, { ok: true, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: await composeStatus() })
    }
  }

  const handleRefresh = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      await bridgeRequest(port, controlToken, 'POST', '/control/refresh', undefined, REFRESH_TIMEOUT_MS)
      sendJson(response, 200, { ok: true, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: await composeStatus() })
    }
  }

  const handleLogout = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      await bridgeRequest(port, controlToken, 'POST', '/control/logout', undefined, REFRESH_TIMEOUT_MS)
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: await composeStatus() })
      return
    }
    let restart = 'ok'
    let restartError
    try {
      if (ensureRegistered()) await ctx.mcpManager.restart(serverName)
    } catch (error) {
      restart = 'failed'
      restartError = error.message
    }
    sendJson(response, 200, {
      ok: true,
      restart,
      ...(restartError ? { restartError } : {}),
      status: await composeStatus(),
    })
  }

  const handleSettings = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.proxy !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 proxy 字段 / Request body is missing proxy' })
      return
    }
    let saved
    try {
      saved = await bridgeRequest(port, controlToken, 'POST', '/control/settings', { proxy: body.proxy }, 10_000)
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
      return
    }
    let restart = 'ok'
    let restartError
    try {
      if (ensureRegistered()) await ctx.mcpManager.restart(serverName)
    } catch (error) {
      restart = 'failed'
      restartError = error.message
    }
    sendJson(response, 200, {
      ok: true,
      saved: saved.status ?? null,
      restart,
      ...(restartError ? { restartError } : {}),
      status: await composeStatus(),
    })
  }

  const handleProbe = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      const probe = await ctx.mcpManager.probe(serverName, { timeoutMs: PROBE_TIMEOUT_MS })
      sendJson(response, 200, { ok: true, probe, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: await composeStatus() })
    }
  }

  const handleRestart = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    state.restarts = 0
    try {
      await spawnBridge()
      if (!ensureRegistered()) {
        throw new Error(state.registrationError || `MCP server "${serverName}" is not registered`)
      }
      await ctx.mcpManager.restart(serverName)
      sendJson(response, 200, { ok: true, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, status: await composeStatus() })
    }
  }

  // ── Blender MCP and shared workspace ────────────────────────────────────

  const blenderStatusPayload = async (force = false) => {
    const detection = await detectBlender({ force })
    return {
      ok: true,
      detection,
      state: readBlenderState(tokenDir),
      mcp: blenderView(),
      port: blenderPort,
      lastTest: state.blenderLastTest,
      workspace: workspace.getPath(),
    }
  }

  const handleBlenderStatus = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'GET') {
      rejectMethod(response, 'GET')
      return
    }
    const force = new URL(request.url, 'http://127.0.0.1').searchParams.get('force') === '1'
    sendJson(response, 200, await blenderStatusPayload(force))
  }

  const handleBlenderInstall = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.id !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 Blender id / Request body is missing a Blender id' })
      return
    }
    const detection = await detectBlender({ force: true })
    const selected = detection.versions.find((entry) => entry.id === body.id)
    if (!selected) {
      sendJson(response, 404, { ok: false, error: '没有找到该 Blender 版本，请重新检测 / Blender version not found; detect again', detection })
      return
    }
    if (!detection.uvx) {
      sendJson(response, 409, {
        ok: false,
        error: '需要 uv/uvx 才能安装 Blender MCP / uv/uvx is required to install Blender MCP',
        uvxMissing: true,
        detection,
      })
      return
    }
    try {
      const result = await installBlenderMCP({ executable: selected.executable, uvxPath: detection.uvx.path })
      const previous = readBlenderState(tokenDir)
      const sameAsPrevious =
        previous &&
        previous.executable &&
        path.resolve(previous.executable).toLowerCase() === path.resolve(selected.executable).toLowerCase()
      const socket = await testBlenderConnection({ port: blenderPort, timeoutMs: 1_500 })
      const addonEnabled = Boolean(
        result.enabled || socket.ok || (sameAsPrevious && previous.addonEnabled === true),
      )
      const saved = {
        executable: selected.executable,
        version: selected.version,
        majorMinor: selected.majorMinor,
        addonDir: result.addonDir,
        addonFile: result.addonFile,
        addonEnabled,
        enabled: addonEnabled,
        needsRestart: addonEnabled ? false : result.needsRestart,
        uvx: detection.uvx.path,
        installedAt: Date.now(),
        message: result.message,
      }
      writeBlenderState(tokenDir, saved)
      if (saved.enabled) {
        await registerBlenderServer()
      } else {
        unregisterBlenderServer()
      }
      const refreshed = await detectBlender({ force: true })
      sendJson(response, 200, {
        ok: true,
        result,
        state: saved,
        detection: refreshed,
        mcp: blenderView(),
      })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message, detection, mcp: blenderView() })
    }
  }

  const handleBlenderEnable = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.enabled !== 'boolean') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 enabled 布尔值 / Request body is missing a boolean enabled' })
      return
    }
    const saved = readBlenderState(tokenDir)
    if (!saved) {
      sendJson(response, 404, { ok: false, error: '尚未安装 Blender MCP / Blender MCP is not installed' })
      return
    }
    if (!body.enabled) {
      unregisterBlenderServer()
      writeBlenderState(tokenDir, { ...saved, enabled: false })
      sendJson(response, 200, { ok: true, state: readBlenderState(tokenDir), mcp: blenderView() })
      return
    }
    if (saved.addonEnabled) {
      const next = { ...saved, enabled: true, needsRestart: false }
      writeBlenderState(tokenDir, next)
      await registerBlenderServer()
      sendJson(response, 200, { ok: true, state: next, mcp: blenderView() })
      return
    }
    try {
      const enabled = await enableBlenderAddon({ executable: saved.executable, majorMinor: saved.majorMinor })
      if (!enabled.enabled) {
        sendJson(response, 409, { ok: false, error: enabled.message, state: saved })
        return
      }
      const next = { ...saved, enabled: true, addonEnabled: true, needsRestart: false, message: enabled.message }
      writeBlenderState(tokenDir, next)
      await registerBlenderServer()
      sendJson(response, 200, { ok: true, state: next, mcp: blenderView() })
    } catch (error) {
      sendJson(response, 502, { ok: false, error: error.message })
    }
  }

  const handleBlenderTest = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    const connection = await testBlenderConnection({ port: blenderPort })
    state.blenderLastTest = { ...connection, at: Date.now() }
    if (connection.ok) {
      const saved = readBlenderState(tokenDir)
      const detection = await detectBlender()
      const savedExecutable = saved?.executable ? path.resolve(saved.executable).toLowerCase() : ''
      const requestedId = body && typeof body.id === 'string' ? body.id : ''
      const selected =
        (requestedId
          ? detection.versions.find((entry) => entry.id === requestedId)
          : undefined) ||
        detection.versions.find((entry) => path.resolve(entry.executable).toLowerCase() === savedExecutable) ||
        detection.versions[0]
      const uvx = saved?.uvx || detection.uvx?.path
      if (uvx) {
        const next = {
          ...(saved || {}),
          ...(selected
            ? {
                executable: selected.executable,
                version: selected.version,
                majorMinor: selected.majorMinor,
                addonDir: selected.addonDir,
                addonFile: path.join(selected.addonDir, 'blender_mcp.py'),
              }
            : {}),
          addonEnabled: true,
          enabled: true,
          needsRestart: false,
          uvx,
          installedAt: saved?.installedAt || Date.now(),
          message: 'Blender MCP socket is reachable / 已通过 Blender MCP 端口检测',
        }
        writeBlenderState(tokenDir, next)
        await registerBlenderServer()
      }
    }
    sendJson(response, 200, { ok: connection.ok, connection, mcp: blenderView() })
  }

  const handleBlenderLaunch = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    let executable
    if (body && typeof body.id === 'string' && body.id) {
      const detection = await detectBlender({ force: true })
      const selected = detection.versions.find((entry) => entry.id === body.id)
      if (!selected) {
        sendJson(response, 404, { ok: false, error: '没有找到所选 Blender 版本，请重新检测 / Selected Blender version not found; detect again' })
        return
      }
      executable = selected.executable
    }
    if (!executable) {
      const saved = readBlenderState(tokenDir)
      executable = saved?.executable
      if (!executable || !fs.existsSync(executable)) {
        const detection = await detectBlender({ force: true })
        executable = detection.versions[0]?.executable
      }
    }
    if (!executable) {
      sendJson(response, 404, { ok: false, error: '没有检测到 Blender，请先安装 Blender / No Blender installation detected; install Blender first' })
      return
    }
    const launched = await launchBlender({ executable, port: blenderPort })
    if (launched.ok) state.blenderLastTest = { ...launched, at: Date.now() }
    sendJson(response, 200, { ok: launched.ok !== false, launched, mcp: blenderView() })
  }

  const handleBlenderInstallUv = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const result = await installUv()
    invalidateBlenderDetection()
    sendJson(response, result.ok ? 200 : 500, result)
  }

  const handleWorkspaceGet = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'GET') {
      rejectMethod(response, 'GET')
      return
    }
    sendJson(response, 200, { ok: true, workspace: workspace.info() })
  }

  const handleWorkspaceSet = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.path !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 path / Request body is missing path' })
      return
    }
    try {
      workspace.setPath(body.path)
      sendJson(response, 200, { ok: true, workspace: workspace.info() })
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
    }
  }

  const handleWorkspaceOpen = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    try {
      sendJson(response, 200, { ok: true, path: workspace.openFolder() })
    } catch (error) {
      sendJson(response, 500, { ok: false, error: error.message })
    }
  }

  const handleWorkspaceSave = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.url !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 url / Request body is missing url' })
      return
    }
    try {
      const file = await workspace.saveUrl(body.url, typeof body.name === 'string' ? body.name : undefined)
      sendJson(response, 200, { ok: true, file, workspace: workspace.info() })
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
    }
  }

  // ── Studio preferences and manual Blender path ───────────────────────────

  const handleStudioSettings = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(response, 400, { ok: false, error: '请求体无效 / Invalid request body' })
      return
    }
    const patch = {}
    if (body.theme !== undefined) {
      if (!STUDIO_THEMES.includes(body.theme)) {
        sendJson(response, 400, { ok: false, error: '主题无效 / Invalid theme' })
        return
      }
      patch.theme = body.theme
    }
    if (body.preferredFormat !== undefined) {
      if (!MODEL_FORMATS.includes(body.preferredFormat)) {
        sendJson(response, 400, { ok: false, error: '下载格式无效 / Invalid download format' })
        return
      }
      patch.preferredFormat = body.preferredFormat
    }
    if (!Object.keys(patch).length) {
      sendJson(response, 400, { ok: false, error: '没有可保存的设置 / No settings to save' })
      return
    }
    try {
      const settings = studioSettings.update(patch)
      sendJson(response, 200, { ok: true, settings, status: await composeStatus() })
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
    }
  }

  const handleBlenderPath = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || typeof body.path !== 'string') {
      sendJson(response, 400, { ok: false, error: '请求体缺少 path / Request body is missing path' })
      return
    }
    const raw = body.path.trim().replace(/^"(.*)"$/, '$1').trim()
    if (!raw) {
      studioSettings.update({ blenderPath: '' })
      setBlenderManualExecutable('')
      invalidateBlenderDetection()
      const detection = await detectBlender({ force: true })
      sendJson(response, 200, {
        ok: true,
        cleared: true,
        detection,
        settings: studioSettings.get(),
        state: readBlenderState(tokenDir),
      })
      return
    }
    try {
      const version = await probeBlenderExecutable(raw)
      studioSettings.update({ blenderPath: version.executable })
      setBlenderManualExecutable(version.executable)
      invalidateBlenderDetection()
      const detection = await detectBlender({ force: true })
      sendJson(response, 200, {
        ok: true,
        version,
        detection,
        settings: studioSettings.get(),
        state: readBlenderState(tokenDir),
      })
    } catch (error) {
      sendJson(response, 400, { ok: false, error: error.message })
    }
  }

  // ── Release update check and install ────────────────────────────────────

  const handleUpdateCheck = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'GET') {
      rejectMethod(response, 'GET')
      return
    }
    const update = await updateChecker.check()
    sendJson(response, 200, { ok: true, update: { ...update, install: projectInstall() } })
  }

  const handleUpdateInstall = async (webCtx, request, response) => {
    if (rejected(webCtx, request, response)) return
    if (request.method !== 'POST') {
      rejectMethod(response, 'POST')
      return
    }
    const body = await readJsonBody(request)
    if (!body || (body.version !== undefined && typeof body.version !== 'string')) {
      sendJson(response, 400, { ok: false, error: '请求体版本无效 / Invalid version in request body' })
      return
    }
    const update = await updateChecker.check()
    if (!update.available || !update.latest) {
      sendJson(response, 409, {
        ok: false,
        error: '当前没有可用更新 / No update is available',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    if (body.version && body.version !== update.latest.version) {
      sendJson(response, 409, {
        ok: false,
        error: '目标版本不是仓库最新版本 / The requested version is not the latest release',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    const installStale =
      updateInstall.status === 'installing' &&
      updateInstall.startedAt > 0 &&
      Date.now() - updateInstall.startedAt > UPDATE_INSTALL_STALE_MS
    if (updateInstall.status === 'installing' && !installStale) {
      sendJson(response, 409, {
        ok: false,
        error: '已有更新正在进行 / An update is already running',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    if (updateInstall.status === 'restart-required' || updateInstall.status === 'installed') {
      sendJson(response, 409, {
        ok: false,
        error: '更新已安装，请重启 Harness / The update is installed; restart Harness',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    const release = updateChecker.latestRelease()
    if (!release || release.version !== update.latest.version) {
      sendJson(response, 409, {
        ok: false,
        error: '仓库 Release 信息不完整 / Release metadata is incomplete',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    const manager = typeof ctx.get === 'function' ? ctx.get('pluginManager') : undefined
    if (!manager || typeof manager.installBundle !== 'function') {
      sendJson(response, 503, {
        ok: false,
        error: '插件管理器不可用，无法自动更新 / The plugin manager is unavailable',
        update: { ...update, install: projectInstall() },
      })
      return
    }
    updateInstall.status = 'installing'
    updateInstall.target = release.version
    updateInstall.startedAt = Date.now()
    updateInstall.result = null
    updateInstall.error = null
    try {
      const result = await withTimeout(
        manager.installBundle(release.assetUrl, {
          enabled: true,
          expected: { name: PACKAGE_NAME, version: release.version },
        }),
        90_000,
        '插件更新安装超时 / Plugin update install timed out',
      )
      const application = result.application
      const status =
        application === 'restart-required'
          ? 'restart-required'
          : application === 'overridden'
            ? 'overridden'
            : application === 'cancelled'
              ? 'failed'
              : application === 'failed'
                ? 'failed'
                : result.changed === false
                  ? 'unchanged'
                  : 'installed'
      updateInstall.status = status
      updateInstall.result = {
        application,
        stage: result.stage,
        target: release.version,
        version: result.version ?? null,
        changed: result.changed === true,
        restartReason: result.restartReason ?? null,
        pendingBuilds: Array.isArray(result.pendingBuilds) ? result.pendingBuilds : [],
        error: result.error
          ? {
              code: result.error.code,
              diagnostic:
                typeof result.error.diagnostic === 'string' ? result.error.diagnostic.slice(0, 2000) : undefined,
            }
          : null,
      }
      if (status === 'failed') updateInstall.error = result.error?.code || 'install failed'
      const ok = status !== 'failed'
      const diagnostic = updateInstall.result.error?.diagnostic
      sendJson(response, ok ? 200 : 502, {
        ok,
        ...(ok ? {} : { error: updateInstall.error || 'install failed' }),
        ...(diagnostic ? { diagnostic } : {}),
        install: projectInstall(true),
        update: { ...updateChecker.snapshot(), install: projectInstall() },
        status: await composeStatus(),
      })
    } catch (error) {
      updateInstall.status = 'failed'
      updateInstall.error = error.message
      sendJson(response, 502, {
        ok: false,
        error: error.message,
        install: projectInstall(true),
        update: { ...updateChecker.snapshot(), install: projectInstall() },
      })
    }
  }

  ctx.inject(['webServer'], (webCtx) => {
    const server = webCtx.webServer
    if (!server || typeof server.register !== 'function') return
    const routes = [
      ['/tripo-mcp/status', handleStatus],
      ['/tripo-mcp/login', handleLogin],
      ['/tripo-mcp/login/cancel', handleCancelLogin],
      ['/tripo-mcp/refresh', handleRefresh],
      ['/tripo-mcp/logout', handleLogout],
      ['/tripo-mcp/settings', handleSettings],
      ['/studio/settings', handleStudioSettings],
      ['/blender/path', handleBlenderPath],
      ['/tripo-mcp/probe', handleProbe],
      ['/tripo-mcp/restart', handleRestart],
      ['/blender/status', handleBlenderStatus],
      ['/blender/install', handleBlenderInstall],
      ['/blender/enable', handleBlenderEnable],
      ['/blender/test', handleBlenderTest],
      ['/blender/launch', handleBlenderLaunch],
      ['/blender/install-uv', handleBlenderInstallUv],
      ['/workspace', handleWorkspaceGet],
      ['/workspace/set', handleWorkspaceSet],
      ['/workspace/open', handleWorkspaceOpen],
      ['/workspace/save', handleWorkspaceSave],
      ['/tripo-mcp/update', handleUpdateCheck],
      ['/tripo-mcp/update/install', handleUpdateInstall],
    ]
    webCtx.effect(() => {
      const disposers = routes.map(([routePath, handler]) =>
        server.register({
          kind: 'exact',
          path: routePath,
          handler: (request, response) => handler(webCtx, request, response),
        }),
      )
      return () => {
        for (const dispose of disposers) {
          if (typeof dispose === 'function') dispose()
        }
      }
    }, 'tripo-mcp: dashboard routes')
  })

  // ── Model-facing helpers and workspace context ──────────────────────────

  ctx.inject(['tools'], (toolCtx) => {
    try {
      const tools = createTripoTools({
        port,
        workspace,
        getPreferredFormat: () => studioSettings.get().preferredFormat,
      })
      toolCtx.effect(() => registerTripoTools(toolCtx, tools), '3d-mcp-studio: workspace and image tools')
    } catch (error) {
      log(`model tools unavailable: ${error.message}`)
    }
  })

  ctx.inject(['systemPrompt'], (promptCtx) => {
    try {
      promptCtx.effect(
        () =>
          promptCtx.systemPrompt.section({
            name: '3d-mcp-studio',
            order: 73,
            text: () => {
              const saved = readBlenderState(tokenDir)
              const settings = studioSettings.get()
              const blenderText = saved?.enabled && blenderView().registered
                ? 'Blender MCP tools are registered as mcp__blender__*: use get_scene_info and execute_blender_code for modeling, arrangement and rendering; import workspace files by their absolute paths.'
                : 'Blender MCP is not enabled. Open the 3D MCP Studio panel to detect Blender, install the add-on and register the tools.'
              return [
                `Shared 3D workspace: ${workspace.getPath()}`,
                'Use tripo_workspace_list to find models and tripo_save_to_workspace to save a signed Tripo model_url or image URL into that directory. Other local MCPs, including Blender, can read the same absolute paths.',
                `Preferred model download format: ${settings.preferredFormat}. When downloading a completed Tripo model into the workspace, call tripo_download_model with its model_id (or pass format explicitly for a one-off request). That tool saves the native file when it already matches, otherwise exports the preferred format; export may require plan quota.`,
                'To create a model from an image the user supplied, call tripo_generate_from_image with the image file path, family, model_version and texture. It uploads the image and submits a Tripo task; this spends Tripo credits. Use tripo_upload_image when only an image_key is needed. Poll the task with the mcp__tripo__* task tools.',
                'Text-to-model quality: never submit a short noun phrase such as "a train". Build a detailed English prompt (typically 500-1500 characters) naming the single subject, silhouette/proportions, every major part and its spatial relationship, materials/colors, style and view; require an isolated object with no ground/background and distinct but connected parts. Add negative_prompt for blurry, merged/fused, abstract, low detail, distorted or duplicate/missing parts. For hard-surface/mechanical subjects use family=hd, a current HD model_version, texture=true, pbr=true, geometry_quality=detailed, texture_quality=detailed and quad=false; omit face_limit to use that HD version\'s detailed default (HD v3.5 defaults to 5,000,000) or use the high end of its schema range. Never use smart_mesh or a low face budget for a train/vehicle/mech/building unless the user asks for low-poly or game-ready. Prefer image-to-model or multiview when a clean reference exists. If the user supplied literal prompt text and asked to preserve it, use it verbatim; otherwise expand the short concept and briefly report the key details. Higher detail may cost more credits; say so.',
                'Reference-image quality for image-to-model/multiview: prefer an isolated, matte, orthographic front or three-quarter reference with a sharp terminator, strong edge contrast and no depth-of-field, SSS/translucency or rim-light spill. For a turnaround, use four strict orthographic views (front 0, right +90, back 180, left -90), same scale and baseline, plain background, 21:9 for tall subjects or 9:16 for long vehicles. Crop a sheet into separate views for multiview; pass only one clean crop to image-to-model. For complex characters or props, extract hair/clothing/shoes/hands/accessories separately and assemble in Blender. The asset-reference-quality reference has templates.',
                blenderText,
              ].join('\n')
            },
          }),
        '3d-mcp-studio: workspace prompt',
      )
    } catch (error) {
      log(`workspace prompt unavailable: ${error.message}`)
    }
  })

  // ── Embedded skill ───────────────────────────────────────────────────────

  ctx.inject(['skills'], (skillCtx) => {
    try {
      const skill = parseSkillMarkdown(fs.readFileSync(SKILL_FILE, 'utf8'))
      if (!skill?.name || !skill.description) {
        log('bundled skill has no name or description; skipped')
        return
      }
      skillCtx.effect(
        () =>
          skillCtx.skills.register({
            name: skill.name,
            description: skill.description,
            ...(skill.whenToUse ? { whenToUse: skill.whenToUse } : {}),
            content: skill.content,
            source: 'bundled',
            provider: 'tripo-mcp',
            resourceBase: { kind: 'directory', path: SKILL_DIR },
          }),
        'tripo-mcp: embedded skill',
      )
    } catch (error) {
      log(`embedded skill unavailable: ${error.message}`)
    }
  })
}
