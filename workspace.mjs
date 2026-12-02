// Shared 3D model workspace with a small persistent selection file.
//
// The workspace is an ordinary directory on the host. Tripo outputs, Blender
// exports and other MCP servers all read the same files, so no import/export
// API is needed between them.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { spawn } from 'node:child_process'

const MODEL_EXTENSIONS = new Set(['.glb', '.gltf', '.fbx', '.obj', '.stl', '.usdz', '.3mf', '.blend', '.ply', '.dae'])
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.tga', '.tif', '.tiff'])
const MAX_DOWNLOAD_BYTES = 512 * 1024 * 1024
const MAX_FILES = 240
const MAX_DEPTH = 3

export function defaultWorkspacePath() {
  if (process.platform === 'win32') {
    const documents = path.join(os.homedir(), 'Documents')
    if (fs.existsSync(documents)) return path.join(documents, 'DSH 3D Workspace')
    return path.join(os.homedir(), 'DSH 3D Workspace')
  }
  return path.join(os.homedir(), 'DSH 3D Workspace')
}

export function workspaceFileExtension(name) {
  return path.extname(String(name || '')).toLowerCase()
}

export function workspaceKind(name) {
  const extension = workspaceFileExtension(name)
  if (extension === '.blend') return 'blend'
  if (MODEL_EXTENSIONS.has(extension)) return 'model'
  if (IMAGE_EXTENSIONS.has(extension)) return 'image'
  return 'other'
}

function isModelOrImage(name) {
  return MODEL_EXTENSIONS.has(workspaceFileExtension(name)) || IMAGE_EXTENSIONS.has(workspaceFileExtension(name))
}

function safeName(name, fallback = 'model') {
  const base = path.basename(String(name || '')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim()
  return base || fallback
}

function uniqueTarget(root, name) {
  const parsed = path.parse(name)
  let candidate = path.join(root, name)
  let index = 1
  while (fs.existsSync(candidate)) {
    candidate = path.join(root, `${parsed.name}-${index}${parsed.ext}`)
    index += 1
  }
  return candidate
}

function inferExtension(url, contentType) {
  const fromUrl = path.extname(new URL(url).pathname).toLowerCase()
  if (isModelOrImage(`file${fromUrl}`)) return fromUrl
  const type = String(contentType || '').split(';')[0].trim().toLowerCase()
  const map = {
    'model/gltf-binary': '.glb',
    'model/gltf+json': '.gltf',
    'application/octet-stream': '.glb',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'application/zip': '.zip',
  }
  return map[type] || fromUrl || '.bin'
}

function defaultFileStem(prefix) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  return `${prefix}-${stamp}`
}

export function createWorkspaceStore({ tokenDir, defaultPath = defaultWorkspacePath() }) {
  const stateFile = path.join(tokenDir, 'workspace.json')
  let currentPath = defaultPath

  function load() {
    try {
      const state = JSON.parse(fs.readFileSync(stateFile, 'utf8').replace(/^\uFEFF/, ''))
      if (state && typeof state.path === 'string' && state.path.trim()) {
        currentPath = path.resolve(state.path.trim())
      }
    } catch {
      currentPath = path.resolve(defaultPath)
    }
    return currentPath
  }

  function writeState() {
    fs.mkdirSync(tokenDir, { recursive: true })
    const tmp = `${stateFile}.tmp`
    fs.writeFileSync(tmp, JSON.stringify({ path: currentPath, updatedAt: Date.now() }, null, 2), { mode: 0o600 })
    fs.renameSync(tmp, stateFile)
  }

  function ensure() {
    fs.mkdirSync(currentPath, { recursive: true })
    return currentPath
  }

  function getPath() {
    return currentPath
  }

  function setPath(input) {
    const trimmed = String(input || '').trim()
    if (!trimmed) throw new Error('工作区路径不能为空 / Workspace path cannot be empty')
    const resolved = path.resolve(trimmed)
    if (path.dirname(resolved) === resolved) {
      throw new Error('不能把磁盘根目录设为工作区 / A drive root cannot be the workspace')
    }
    const windows = path.join(process.env.SystemRoot || 'C:\\Windows')
    if (resolved.toLowerCase().startsWith(windows.toLowerCase() + path.sep)) {
      throw new Error('不能把 Windows 系统目录设为工作区 / The Windows system directory cannot be the workspace')
    }
    fs.mkdirSync(resolved, { recursive: true })
    currentPath = resolved
    writeState()
    return currentPath
  }

  function scan(root, list, state, depth = 0) {
    if (list.length >= MAX_FILES || depth > MAX_DEPTH) {
      state.truncated = true
      return
    }
    let entries
    try {
      entries = fs.readdirSync(root, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (list.length >= MAX_FILES) {
        state.truncated = true
        return
      }
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name.startsWith('.')) continue
      const full = path.join(root, entry.name)
      if (entry.isDirectory()) {
        scan(full, list, state, depth + 1)
        continue
      }
      if (!entry.isFile() || !isModelOrImage(entry.name)) continue
      let stat
      try {
        stat = fs.statSync(full)
      } catch {
        continue
      }
      state.totalBytes += stat.size
      list.push({
        name: entry.name,
        relativePath: path.relative(currentPath, full),
        path: full,
        size: stat.size,
        modifiedAt: stat.mtimeMs,
        format: workspaceFileExtension(entry.name).replace(/^\./, ''),
        kind: workspaceKind(entry.name),
      })
    }
  }

  function listFiles() {
    ensure()
    const files = []
    const state = { totalBytes: 0, truncated: false }
    scan(currentPath, files, state)
    files.sort((a, b) => b.modifiedAt - a.modifiedAt)
    return {
      path: currentPath,
      files,
      count: files.length,
      totalBytes: state.totalBytes,
      truncated: state.truncated,
      maxFiles: MAX_FILES,
    }
  }

  function info() {
    ensure()
    let writable = false
    try {
      fs.accessSync(currentPath, fs.constants.W_OK)
      writable = true
    } catch {}
    const listed = listFiles()
    return {
      path: currentPath,
      exists: fs.existsSync(currentPath),
      writable,
      ...listed,
    }
  }

  function saveBuffer(name, buffer) {
    ensure()
    let chosen = safeName(name, defaultFileStem('model'))
    if (!path.extname(chosen)) chosen += '.bin'
    const target = uniqueTarget(currentPath, chosen)
    fs.writeFileSync(target, buffer)
    return {
      name: path.basename(target),
      path: target,
      size: buffer.length,
      kind: workspaceKind(target),
      format: workspaceFileExtension(target).replace(/^\./, ''),
    }
  }

  async function saveUrl(url, name) {
    const parsed = new URL(String(url))
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('只支持 http/https 下载地址 / Only http/https download URLs are supported')
    }
    ensure()
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(180_000),
      headers: { 'user-agent': 'dsh-3d-mcp/1.1' },
    })
    if (!response.ok) throw new Error(`下载失败 / Download failed: HTTP ${response.status}`)
    const length = Number(response.headers.get('content-length') || 0)
    if (length > MAX_DOWNLOAD_BYTES) throw new Error('文件超过 512 MiB 上限 / File exceeds the 512 MiB limit')
    const extension = inferExtension(url, response.headers.get('content-type'))
    const urlBase = path.basename(new URL(url).pathname)
    const preferred = name || (urlBase && isModelOrImage(urlBase) ? urlBase : undefined)
    let chosen = preferred ? safeName(preferred, defaultFileStem('download')) : defaultFileStem('download')
    if (!path.extname(chosen)) chosen += extension
    const target = uniqueTarget(currentPath, chosen)
    const tmp = `${target}.part`
    let size = 0
    const limiter = new TransformStream({
      transform(chunk, controller) {
        size += chunk.byteLength
        if (size > MAX_DOWNLOAD_BYTES) {
          controller.error(new Error('文件超过 512 MiB 上限 / File exceeds the 512 MiB limit'))
          return
        }
        controller.enqueue(chunk)
      },
    })
    try {
      await pipeline(Readable.fromWeb(response.body.pipeThrough(limiter)), fs.createWriteStream(tmp))
      fs.renameSync(tmp, target)
    } catch (error) {
      try {
        fs.rmSync(tmp, { force: true })
      } catch {}
      throw error
    }
    return {
      name: path.basename(target),
      path: target,
      size,
      kind: workspaceKind(target),
      format: workspaceFileExtension(target).replace(/^\./, ''),
    }
  }

  function openFolder() {
    ensure()
    let command
    let args
    if (process.platform === 'win32') {
      command = 'explorer.exe'
      args = [currentPath]
    } else if (process.platform === 'darwin') {
      command = 'open'
      args = [currentPath]
    } else {
      command = 'xdg-open'
      args = [currentPath]
    }
    const child = spawn(command, args, { detached: true, stdio: 'ignore' })
    child.unref()
    return currentPath
  }

  load()
  return { getPath, setPath, ensure, info, listFiles, saveBuffer, saveUrl, openFolder }
}
