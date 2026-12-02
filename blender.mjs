// Blender MCP integration for the 3D MCP Studio bundle.
//
// This module detects installed Blender builds, installs the upstream MCP for
// Blender add-on into the selected build, enables it headlessly, tests the
// add-on's loopback socket and launches Blender. The MCP server itself is the
// upstream `mcp-for-blender` package, installed and run through `uvx`.
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const VENDOR_DIR = path.join(here, 'vendor')
const BUNDLED_UVX = path.join(VENDOR_DIR, 'uvx.exe')
const BUNDLED_ADDON = path.join(VENDOR_DIR, 'blender_mcp.py')

export const BLENDER_MCP_PACKAGE = 'mcp-for-blender@2.4.1'
export const BLENDER_MCP_VERSION = '2.4.1'
export const BLENDER_MCP_PORT = 9876
const ADDON_FILE = 'blender_mcp.py'
const ADDON_MODULE = 'blender_mcp'
const VERSION_RE = /Blender\s+(\d+)\.(\d+)(?:\.(\d+))?/i
const PATH_VERSION_RE = /Blender[ _-]*(\d+)\.(\d+)(?:\.(\d+))?/i
const DETECT_CACHE_MS = 45_000
const ENABLE_TIMEOUT_MS = 180_000
const INSTALL_TIMEOUT_MS = 180_000
const VERSION_TIMEOUT_MS = 20_000
const LOGIN_ENABLE_SCRIPT = String.raw`
import json, sys
import addon_utils, bpy
module = sys.argv[sys.argv.index("--") + 1]
names = {"MCP for Blender", "Blender MCP"}
result = {"already": [], "enabled": False, "error": None}
try:
    enabled = {a.module for a in bpy.context.preferences.addons}
    for mod in addon_utils.modules(refresh=True):
        if mod.__name__ in enabled and addon_utils.module_bl_info(mod).get("name") in names:
            result["already"].append(mod.__name__)
    if not result["already"]:
        result["enabled"] = addon_utils.enable(module, default_set=True) is not None
        if result["enabled"]:
            bpy.ops.wm.save_userpref()
        else:
            result["error"] = "Blender couldn't load " + module
except Exception as exc:
    result["error"] = str(exc)
print("BLENDER_MCP_RESULT " + json.dumps(result))
`

const detectCache = { at: 0, value: null }
let manualExecutable = ''

/** Set (or clear) a user-supplied Blender executable that must be included in detection. */
export function setBlenderManualExecutable(value) {
  manualExecutable = typeof value === 'string' && value.trim() ? path.resolve(value.trim()) : ''
  invalidateBlenderDetection()
}

export function getBlenderManualExecutable() {
  return manualExecutable
}

function run(command, args, options = {}) {
  const timeoutMs = options.timeoutMs ?? 30_000
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(command, args, {
        cwd: options.cwd,
        env: { ...process.env, ...(options.env || {}) },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      resolve({ code: -1, stdout: '', stderr: error.message, timedOut: false })
      return
    }
    const out = []
    const err = []
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill()
      } catch {}
    }, timeoutMs)
    child.stdout?.on('data', (chunk) => out.push(chunk))
    child.stderr?.on('data', (chunk) => err.push(chunk))
    child.once('error', (error) => {
      clearTimeout(timer)
      resolve({ code: -1, stdout: Buffer.concat(out).toString('utf8'), stderr: error.message, timedOut })
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      resolve({
        code: typeof code === 'number' ? code : -1,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
        timedOut,
      })
    })
  })
}

function firstLine(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0)
}

function uniquePaths(paths) {
  const seen = new Set()
  const result = []
  for (const candidate of paths) {
    if (typeof candidate !== 'string' || candidate.trim() === '') continue
    const resolved = path.resolve(candidate.trim())
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved
    if (seen.has(key)) continue
    seen.add(key)
    result.push(resolved)
  }
  return result
}

function childDirectories(parent) {
  try {
    return fs
      .readdirSync(parent, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(parent, entry.name))
  } catch {
    return []
  }
}

function executableCandidatesFromRoot(root) {
  const candidates = []
  if (!root) return candidates
  const direct = path.join(root, 'blender.exe')
  if (fs.existsSync(direct)) candidates.push(direct)
  for (const child of childDirectories(root)) {
    if (!/^blender/i.test(path.basename(child))) continue
    const executable = path.join(child, 'blender.exe')
    if (fs.existsSync(executable)) candidates.push(executable)
  }
  return candidates
}

function registryBlenderRoots() {
  if (process.platform !== 'win32') return []
  const keys = [
    'HKLM\\SOFTWARE\\BlenderFoundation\\Blender',
    'HKLM\\SOFTWARE\\WOW6432Node\\BlenderFoundation\\Blender',
    'HKCU\\SOFTWARE\\BlenderFoundation\\Blender',
  ]
  const roots = []
  for (const key of keys) {
    let result
    try {
      result = spawnSync('reg.exe', ['query', key, '/s'], {
        windowsHide: true,
        encoding: 'utf8',
        timeout: 15_000,
        maxBuffer: 4 * 1024 * 1024,
      })
    } catch {
      continue
    }
    for (const line of String(result.stdout || '').split(/\r?\n/)) {
      const match = /\b(?:InstallDir|InstallPath|Path)\s+REG_SZ\s+(.+)$/i.exec(line.trim())
      if (match) roots.push(match[1].trim())
    }
  }
  return roots
}

async function readVersion(executable) {
  const result = await run(executable, ['--version'], { timeoutMs: VERSION_TIMEOUT_MS })
  const match = VERSION_RE.exec(result.stdout) || VERSION_RE.exec(result.stderr)
  if (match) {
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3] || 0),
      version: `${match[1]}.${match[2]}${match[3] ? `.${match[3]}` : ''}`,
      majorMinor: `${match[1]}.${match[2]}`,
    }
  }
  const pathMatch = PATH_VERSION_RE.exec(executable)
  if (pathMatch) {
    return {
      major: Number(pathMatch[1]),
      minor: Number(pathMatch[2]),
      patch: Number(pathMatch[3] || 0),
      version: `${pathMatch[1]}.${pathMatch[2]}${pathMatch[3] ? `.${pathMatch[3]}` : ''}`,
      majorMinor: `${pathMatch[1]}.${pathMatch[2]}`,
    }
  }
  return null
}

/**
 * Validate a user-supplied Blender executable. Unlike readVersion(), this must
 * see real `Blender x.y.z` output, not a version-looking folder name.
 */
export async function probeBlenderExecutable(value) {
  const executable = path.resolve(String(value || '').trim())
  if (!fs.existsSync(executable)) throw new Error('Blender 路径不存在 / Blender path does not exist')
  if (!fs.statSync(executable).isFile()) throw new Error('Blender 路径不是文件 / Blender path is not a file')
  const result = await run(executable, ['--version'], { timeoutMs: VERSION_TIMEOUT_MS })
  const match = VERSION_RE.exec(result.stdout) || VERSION_RE.exec(result.stderr)
  if (!match) {
    throw new Error(
      '该文件没有返回 Blender 版本，请确认选择的是 blender.exe / The file did not return a Blender version; select blender.exe',
    )
  }
  return {
    executable,
    version: `${match[1]}.${match[2]}${match[3] ? `.${match[3]}` : ''}`,
    majorMinor: `${match[1]}.${match[2]}`,
  }
}

export function blenderAppDataBase() {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Blender Foundation', 'Blender')
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Blender')
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'blender')
}

export function addonDirectoryFor(majorMinor) {
  return path.join(blenderAppDataBase(), majorMinor, 'scripts', 'addons')
}

export function hasAddon(addonsDir) {
  return (
    fs.existsSync(path.join(addonsDir, ADDON_FILE)) ||
    fs.existsSync(path.join(addonsDir, ADDON_MODULE, '__init__.py'))
  )
}

export async function blenderIsRunning() {
  if (process.platform === 'win32') {
    const result = await run('tasklist.exe', ['/FI', 'IMAGENAME eq blender.exe', '/NH'], { timeoutMs: 15_000 })
    return /blender\.exe/i.test(result.stdout)
  }
  const result = await run('pgrep', ['-xi', 'blender'], { timeoutMs: 10_000 })
  return result.code === 0
}

export async function findUvx() {
  if (process.platform === 'win32' && process.arch === 'x64' && fs.existsSync(BUNDLED_UVX)) {
    return { path: BUNDLED_UVX, source: 'bundled' }
  }
  if (process.env.UVX_PATH && fs.existsSync(process.env.UVX_PATH)) {
    return { path: path.resolve(process.env.UVX_PATH), source: 'env' }
  }
  const where = await run(process.platform === 'win32' ? 'where.exe' : 'which', ['uvx'], { timeoutMs: 10_000 })
  const first = firstLine(where.stdout)
  if (first && fs.existsSync(first)) return { path: first, source: 'path' }
  const candidates = [
    path.join(os.homedir(), '.local', 'bin', 'uvx.exe'),
    path.join(os.homedir(), '.cargo', 'bin', 'uvx.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'uv', 'bin', 'uvx.exe'),
    path.join(process.env.ProgramFiles || '', 'uv', 'uvx.exe'),
    path.join(os.homedir(), '.local', 'bin', 'uvx'),
    '/usr/local/bin/uvx',
    '/opt/homebrew/bin/uvx',
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return { path: candidate, source: 'common' }
  }
  return null
}

export async function installUv() {
  if (process.platform !== 'win32') {
    return { ok: false, error: '自动安装 uv 仅支持 Windows；请从 https://docs.astral.sh/uv/ 安装后重试。 / Automatic uv installation is Windows-only; install uv from https://docs.astral.sh/uv/ and retry.' }
  }
  const existing = await findUvx()
  if (existing) return { ok: true, ...existing, alreadyInstalled: true }
  const targetDir = path.join(os.homedir(), '.local', 'bin')
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-uv-'))
  const zipPath = path.join(tempDir, 'uv.zip')
  try {
    const response = await fetch(
      `https://github.com/astral-sh/uv/releases/latest/download/uv-${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-pc-windows-msvc.zip`,
      {
        redirect: 'follow',
        signal: AbortSignal.timeout(180_000),
      },
    )
    if (!response.ok) throw new Error(`download HTTP ${response.status}`)
    fs.writeFileSync(zipPath, Buffer.from(await response.arrayBuffer()))
    const extractDir = path.join(tempDir, 'extract')
    const expand = await run('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`,
    ], { timeoutMs: 120_000 })
    if (expand.code !== 0) throw new Error(expand.stderr.trim() || 'Expand-Archive failed')
    const uvxSource = findFileRecursive(extractDir, 'uvx.exe')
    const uvSource = findFileRecursive(extractDir, 'uv.exe')
    if (!uvxSource || !uvSource) throw new Error('uv binaries were not found in the archive')
    fs.mkdirSync(targetDir, { recursive: true })
    fs.copyFileSync(uvxSource, path.join(targetDir, 'uvx.exe'))
    fs.copyFileSync(uvSource, path.join(targetDir, 'uv.exe'))
    return { ok: true, path: path.join(targetDir, 'uvx.exe'), source: 'downloaded' }
  } catch (error) {
    return { ok: false, error: error.message }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

function findFileRecursive(root, name) {
  const stack = [root]
  while (stack.length > 0) {
    const current = stack.pop()
    let entries
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name)
      if (entry.isFile() && entry.name.toLowerCase() === name.toLowerCase()) return full
      if (entry.isDirectory()) stack.push(full)
    }
  }
  return undefined
}

async function candidateExecutables() {
  const candidates = []
  if (manualExecutable && fs.existsSync(manualExecutable) && fs.statSync(manualExecutable).isFile()) {
    candidates.push(manualExecutable)
  }
  const extra = process.env.BLENDER_MCP_EXTRA_PATHS
  if (extra) {
    for (const entry of extra.split(path.delimiter)) {
      const resolved = path.resolve(entry.trim())
      if (fs.existsSync(resolved)) {
        if (fs.statSync(resolved).isDirectory()) {
          const executable = path.join(resolved, 'blender.exe')
          if (fs.existsSync(executable)) candidates.push(executable)
        } else {
          candidates.push(resolved)
        }
      }
    }
  }
  const which = await run(process.platform === 'win32' ? 'where.exe' : 'which', ['blender'], { timeoutMs: 10_000 })
  for (const line of which.stdout.split(/\r?\n/)) {
    const candidate = line.trim()
    if (!candidate) continue
    if (/[\\/]WindowsApps[\\/]/i.test(candidate)) continue
    candidates.push(candidate)
  }
  if (process.platform !== 'win32') {
    for (const candidate of ['/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender']) {
      if (fs.existsSync(candidate)) candidates.push(candidate)
    }
    if (process.platform === 'darwin') {
      for (const root of ['/Applications', path.join(os.homedir(), 'Applications')]) {
        for (const child of childDirectories(root)) {
          if (!/^Blender/i.test(path.basename(child))) continue
          const executable = path.join(child, 'Contents', 'MacOS', 'Blender')
          if (fs.existsSync(executable)) candidates.push(executable)
        }
      }
    }
  }
  const programRoots = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs') : undefined,
  ].filter(Boolean)
  for (const root of programRoots) {
    candidates.push(...executableCandidatesFromRoot(path.join(root, 'Blender Foundation')))
    candidates.push(...executableCandidatesFromRoot(path.join(root, 'Blender')))
  }
  const steamCandidates = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Steam', 'steamapps', 'common', 'Blender', 'blender.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Steam', 'steamapps', 'common', 'Blender', 'blender.exe'),
  ]
  candidates.push(...steamCandidates.filter((candidate) => fs.existsSync(candidate)))
  for (const root of registryBlenderRoots()) {
    const executable = path.join(root, 'blender.exe')
    if (fs.existsSync(executable)) candidates.push(executable)
    if (path.basename(root).toLowerCase() === 'blender.exe' && fs.existsSync(root)) candidates.push(root)
  }
  return uniquePaths(candidates)
}

export async function detectBlender({ force = false } = {}) {
  if (!force && detectCache.value && Date.now() - detectCache.at < DETECT_CACHE_MS) {
    return detectCache.value
  }
  const uvx = await findUvx()
  const running = await blenderIsRunning()
  const versions = []
  for (const executable of await candidateExecutables()) {
    if (!fs.existsSync(executable)) continue
    const version = await readVersion(executable)
    if (!version) continue
    const installDir = path.dirname(executable)
    const addonDir = addonDirectoryFor(version.majorMinor)
    const installed = hasAddon(addonDir)
    const source =
      manualExecutable && path.resolve(executable).toLowerCase() === path.resolve(manualExecutable).toLowerCase()
        ? 'manual'
        : 'auto'
    versions.push({
      id: crypto.createHash('sha1').update(executable.toLowerCase()).digest('hex').slice(0, 12),
      version: version.version,
      majorMinor: version.majorMinor,
      executable,
      installDir,
      addonDir,
      addonInstalled: installed,
      running,
      source,
    })
  }
  versions.sort((a, b) => b.majorMinor.localeCompare(a.majorMinor, undefined, { numeric: true }) || b.version.localeCompare(a.version, undefined, { numeric: true }))
  const value = {
    versions,
    uvx: uvx ? { path: uvx.path, source: uvx.source } : null,
    running,
    platform: process.platform,
  }
  detectCache.at = Date.now()
  detectCache.value = value
  return value
}

export function invalidateBlenderDetection() {
  detectCache.at = 0
  detectCache.value = null
}

export function safeToSavePrefs(majorMinor) {
  const base = blenderAppDataBase()
  const prefs = path.join(base, majorMinor, 'config', 'userpref.blend')
  if (fs.existsSync(prefs)) return true
  try {
    const others = fs
      .readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\d+\.\d+$/.test(entry.name) && entry.name !== majorMinor)
    return others.length === 0
  } catch {
    return true
  }
}

export async function enableBlenderAddon({ executable, majorMinor }) {
  if (!executable || !fs.existsSync(executable)) {
    return { enabled: false, needsRestart: false, message: 'Blender 可执行文件不存在 / Blender executable not found' }
  }
  if (await blenderIsRunning()) {
    return {
      enabled: false,
      needsRestart: true,
      message: 'Blender 正在运行。请重启 Blender，然后在 3D 视图侧栏启用「MCP for Blender」。 / Blender is running. Restart it, then enable “MCP for Blender” in the 3D viewport sidebar.',
    }
  }
  if (majorMinor && !safeToSavePrefs(majorMinor)) {
    return {
      enabled: false,
      needsRestart: true,
      message: `Blender ${majorMinor} 还没有首次打开过。请先打开一次 Blender（选择是否迁移旧设置），然后在 3D 视图侧栏启用「MCP for Blender」。 / Open Blender ${majorMinor} once (choose whether to migrate settings), then enable “MCP for Blender” in the 3D viewport sidebar.`,
    }
  }
  const result = await run(
    executable,
    ['--background', '--python-expr', LOGIN_ENABLE_SCRIPT, '--', ADDON_MODULE],
    { timeoutMs: ENABLE_TIMEOUT_MS, env: { BLENDERMCP_NO_UPDATE_CHECK: '1' } },
  )
  let parsed = null
  for (const line of result.stdout.split(/\r?\n/)) {
    if (line.startsWith('BLENDER_MCP_RESULT ')) {
      try {
        parsed = JSON.parse(line.slice('BLENDER_MCP_RESULT '.length))
      } catch {}
    }
  }
  const enabled = Boolean(parsed && (parsed.enabled || (parsed.already && parsed.already.length > 0)))
  if (parsed?.error) return { enabled: false, needsRestart: false, message: parsed.error }
  if (!enabled) {
    return {
      enabled: false,
      needsRestart: false,
      message: 'Blender 未能自动启用插件，请在 3D 视图侧栏手动启用「MCP for Blender」。 / Blender could not enable the add-on automatically; enable “MCP for Blender” manually in the 3D viewport sidebar.',
    }
  }
  return { enabled: true, needsRestart: false, message: '已在 Blender 中启用插件。 / Add-on enabled in Blender.' }
}

export async function installBlenderMCP({ executable, uvxPath }) {
  if (!executable || !fs.existsSync(executable)) throw new Error('Blender 可执行文件不存在 / Blender executable not found')
  const version = await readVersion(executable)
  if (!version) throw new Error('无法读取该 Blender 的版本 / Could not read this Blender version')
  const addonDir = addonDirectoryFor(version.majorMinor)
  fs.mkdirSync(addonDir, { recursive: true })
  let install
  if (fs.existsSync(BUNDLED_ADDON)) {
    fs.copyFileSync(BUNDLED_ADDON, path.join(addonDir, ADDON_FILE))
    install = { code: 0, stdout: 'bundled Blender MCP add-on', stderr: '' }
  } else {
    const uvx = uvxPath || (await findUvx())?.path
    if (!uvx) {
      const error = new Error('需要 uv/uvx 才能安装 Blender MCP；请先安装 uv。 / uv/uvx is required to install Blender MCP; install uv first.')
      error.code = 'UVX_MISSING'
      throw error
    }
    install = await run(uvx, [BLENDER_MCP_PACKAGE, 'install-addon', '--addons-dir', addonDir], {
      timeoutMs: INSTALL_TIMEOUT_MS,
      env: { BLENDERMCP_NO_UPDATE_CHECK: '1' },
    })
  }
  const installed = hasAddon(addonDir)
  if (!installed) {
    const detail = (install.stderr || install.stdout || '').trim().slice(0, 1200)
    throw new Error(`安装 Blender MCP 插件失败 / Failed to install the Blender MCP add-on: ${detail || `uvx exit ${install.code}`}`)
  }
  invalidateBlenderDetection()
  const enable = await enableBlenderAddon({ executable, majorMinor: version.majorMinor })
  return {
    installed: true,
    enabled: enable.enabled,
    needsRestart: enable.needsRestart,
    addonDir,
    addonFile: path.join(addonDir, ADDON_FILE),
    version: version.version,
    majorMinor: version.majorMinor,
    message: enable.message,
    output: (install.stdout || install.stderr || '').trim().slice(0, 2000),
  }
}

export function testBlenderConnection({ host = '127.0.0.1', port = BLENDER_MCP_PORT, timeoutMs = 5_000 } = {}) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    let settled = false
    let data = ''
    const finish = (value) => {
      if (settled) return
      settled = true
      try {
        socket.destroy()
      } catch {}
      resolve(value)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => {
      socket.write(JSON.stringify({ type: 'ping' }) + '\n')
    })
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8')
      const trimmed = data.trim()
      if (!trimmed) return
      try {
        const message = JSON.parse(trimmed)
        finish({ ok: message.status === 'success' || message.result?.pong === true, response: message, port })
      } catch {
        // The add-on sends one JSON object without a trailing newline; keep
        // reading until the object is complete.
      }
    })
    socket.once('timeout', () => finish({ ok: false, error: `等待 Blender 响应超时 / Timed out after ${timeoutMs} ms`, port }))
    socket.once('error', (error) => {
      const message = error.code === 'ECONNREFUSED'
        ? `Blender 的 MCP 端口 ${port} 未监听：请打开 Blender，并在 3D 视图侧栏启动 MCP for Blender。 / Blender's MCP port ${port} is not listening: open Blender and start MCP for Blender in the 3D viewport sidebar.`
        : error.message
      finish({ ok: false, error: message, code: error.code, port })
    })
  })
}

export async function waitForBlender({ port = BLENDER_MCP_PORT, timeoutMs = 60_000 } = {}) {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    const probe = await testBlenderConnection({ port, timeoutMs: 2_000 })
    if (probe.ok) return { ...probe, waitedMs: Date.now() - startedAt }
    await new Promise((resolve) => setTimeout(resolve, 1_000))
  }
  return { ok: false, error: `Blender MCP 端口在 ${Math.round(timeoutMs / 1000)} 秒内未就绪 / Blender MCP port was not ready within ${Math.round(timeoutMs / 1000)} s`, port }
}

export async function launchBlender({ executable, port = BLENDER_MCP_PORT, timeoutMs = 60_000 }) {
  const existing = await testBlenderConnection({ port, timeoutMs: 2_000 })
  if (existing.ok) return { opened: true, alreadyRunning: true, ...existing }
  if (await blenderIsRunning()) {
    return {
      opened: false,
      running: true,
      error: 'Blender 已在运行，但 MCP 端口未监听。请在 Blender 中启用插件并启动 MCP Server，或重启 Blender。 / Blender is running but the MCP port is not listening. Enable the add-on and start MCP Server in Blender, or restart Blender.',
    }
  }
  if (!executable || !fs.existsSync(executable)) {
    return { opened: false, error: 'Blender 可执行文件不存在 / Blender executable not found' }
  }
  const child = spawn(executable, [], { detached: true, stdio: 'ignore', windowsHide: false })
  child.unref()
  const ready = await waitForBlender({ port, timeoutMs })
  return { opened: true, pid: child.pid, ...ready }
}

export function readBlenderState(tokenDir) {
  try {
    const raw = fs.readFileSync(path.join(tokenDir, 'blender.json'), 'utf8').replace(/^\uFEFF/, '')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function writeBlenderState(tokenDir, state) {
  fs.mkdirSync(tokenDir, { recursive: true })
  const file = path.join(tokenDir, 'blender.json')
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file)
}

export { ADDON_FILE, ADDON_MODULE }
