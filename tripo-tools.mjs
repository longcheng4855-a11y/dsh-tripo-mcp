// Model-facing Tripo helpers that need the host filesystem: image upload,
// upload+generation, workspace listing, and saving signed URLs into the shared
// 3D workspace. MCP calls travel through the local Tripo bridge.
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MCP_TIMEOUT_MS = 120_000
const EXPORT_TIMEOUT_MS = 240_000
const DOWNLOAD_FORMATS = ['glb', 'fbx', 'obj', 'stl', 'usdz', '3mf']

function httpJson(port, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(JSON.stringify(body), 'utf8')
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        path: '/mcp',
        method: 'POST',
        timeout: timeoutMs,
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          'content-length': payload.length,
        },
      },
      (response) => {
        const chunks = []
        response.on('data', (chunk) => chunks.push(chunk))
        response.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8')
          if (response.statusCode >= 400) {
            reject(new Error(`Tripo MCP HTTP ${response.statusCode}: ${text.slice(0, 500)}`))
            return
          }
          const contentType = String(response.headers['content-type'] || '')
          try {
            if (contentType.includes('text/event-stream')) {
              for (const line of text.split(/\r?\n/)) {
                if (!line.startsWith('data:')) continue
                const message = JSON.parse(line.slice(5).trim())
                if (message.id === body.id) {
                  resolve(message)
                  return
                }
              }
              reject(new Error('Tripo MCP returned an SSE response without a matching message'))
              return
            }
            resolve(JSON.parse(text))
          } catch (error) {
            reject(new Error(`Tripo MCP returned invalid JSON: ${text.slice(0, 500)}`))
          }
        })
      },
    )
    request.once('error', reject)
    request.once('timeout', () => request.destroy(new Error('Tripo MCP request timed out')))
    request.write(payload)
    request.end()
  })
}

function toolText(result) {
  if (result?.structuredContent !== undefined) return result.structuredContent
  const content = Array.isArray(result?.content) ? result.content : []
  const text = content.find((part) => part?.type === 'text')?.text
  if (typeof text !== 'string') return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function callMcpTool(port, name, args) {
  const initialize = await httpJson(
    port,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'dsh-tripo-tools', version: '1.3.0' },
      },
    },
    MCP_TIMEOUT_MS,
  )
  if (initialize?.error) throw new Error(`Tripo MCP initialize failed: ${initialize.error.message || 'unknown error'}`)
  const response = await httpJson(
    port,
    {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name, arguments: args },
    },
    MCP_TIMEOUT_MS,
  )
  if (response?.error) throw new Error(`Tripo ${name} failed: ${response.error.message || 'unknown error'}`)
  const result = response?.result
  if (result?.isError) {
    const value = toolText(result)
    throw new Error(typeof value === 'string' ? value : JSON.stringify(value))
  }
  const value = toolText(result)
  if (value === undefined) throw new Error(`Tripo ${name} returned no content`)
  return value
}

function inferImageType(file) {
  const mime = IMAGE_MIME[path.extname(file).toLowerCase()]
  if (!mime) throw new Error('仅支持 PNG、JPEG 或 WebP 图片 / Only PNG, JPEG or WebP images are supported')
  return mime
}

async function uploadImage(port, file, contentType) {
  const resolved = path.resolve(String(file || ''))
  const stat = fs.statSync(resolved)
  if (!stat.isFile()) throw new Error(`不是文件 / Not a file: ${resolved}`)
  if (stat.size < 1 || stat.size > MAX_IMAGE_BYTES) {
    throw new Error('图片大小必须在 1 字节到 20 MiB 之间 / Image must be between 1 byte and 20 MiB')
  }
  const mime = contentType || inferImageType(resolved)
  if (!Object.values(IMAGE_MIME).includes(mime)) {
    throw new Error(`不支持的图片类型 / Unsupported image type: ${mime}`)
  }
  const grantResult = await callMcpTool(port, 'tripo_create_image_upload_grant', {
    content_type: mime,
    size_bytes: stat.size,
  })
  const grant = grantResult?.upload_grant || grantResult
  if (!grant?.upload_url || !grant?.object_key) {
    throw new Error(`Tripo 上传授权响应缺少 upload_url/object_key / Tripo upload grant is missing upload_url/object_key: ${JSON.stringify(grantResult).slice(0, 500)}`)
  }
  const bytes = fs.readFileSync(resolved)
  const headers = {}
  for (const [key, value] of Object.entries(grant.required_headers || {})) headers[key] = String(value)
  const upload = await fetch(grant.upload_url, {
    method: 'PUT',
    headers,
    body: bytes,
    signal: AbortSignal.timeout(120_000),
  })
  if (!upload.ok) {
    const text = await upload.text().catch(() => '')
    throw new Error(`Tripo 上传失败 / Tripo upload failed: HTTP ${upload.status} ${text.slice(0, 300)}`)
  }
  return {
    object_key: grant.object_key,
    content_type: mime,
    size_bytes: stat.size,
    expire_time: grant.expire_time || null,
    upload_host: new URL(grant.upload_url).host,
    file: resolved,
  }
}

function requireObject(args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('工具参数必须是对象 / Tool arguments must be an object')
  }
  return args
}

function optionalBoolean(args, key) {
  return typeof args[key] === 'boolean' ? args[key] : undefined
}

function optionalInteger(args, key) {
  return Number.isInteger(args[key]) ? args[key] : undefined
}

function optionalString(args, key) {
  return typeof args[key] === 'string' && args[key].trim() ? args[key].trim() : undefined
}

function jsonOutput(description) {
  return {
    schema: {
      type: 'object',
      additionalProperties: true,
      description,
    },
    render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  }
}

function modelUrlFromAsset(value) {
  return value?.model_url || value?.asset?.model_url || value?.model?.model_url || null
}

function taskFrom(value) {
  return value?.task && typeof value.task === 'object' ? value.task : value && typeof value === 'object' ? value : {}
}

function taskIdFrom(task) {
  return task?.task_id || task?.taskId || task?.id || null
}

function exportIdFrom(task) {
  return task?.export_id || task?.exportId || task?.result?.export_id || null
}

function formatFromUrl(url) {
  try {
    const extension = path.extname(new URL(url).pathname).toLowerCase().replace(/^\./, '')
    return DOWNLOAD_FORMATS.includes(extension) ? extension : ''
  } catch {
    return ''
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function exportDownloadUrl(port, modelId, format, name) {
  const call = {
    source_model_id: modelId,
    format,
    idempotency_key: `dsh-download-${crypto.randomUUID()}`,
  }
  if (name) call.name = String(name).replace(/\.[^./\\]+$/, '').slice(0, 240)
  if (format === 'fbx') {
    call.fbx_preset = 'blender'
    call.texture_packaging = 'embedded'
  } else if (format === 'obj') {
    // A textured OBJ needs a texture package; it downloads as a zip.
    call.texture_packaging = 'zip'
  }
  let task = taskFrom(await callMcpTool(port, 'tripo_export_model', call))
  let taskId = taskIdFrom(task)
  const deadline = Date.now() + EXPORT_TIMEOUT_MS
  while (taskId) {
    const status = String(task.status || '').toLowerCase()
    if (['success', 'succeeded', 'completed', 'done'].includes(status)) break
    if (['failed', 'cancelled', 'canceled', 'expired', 'error'].includes(status)) {
      throw new Error(`Tripo export ${status}: ${task.error || task.message || task.id || taskId}`)
    }
    if (Date.now() > deadline) throw new Error('Tripo export timed out; the export task is still pending')
    await sleep(3_000)
    task = taskFrom(await callMcpTool(port, 'tripo_get_model_task', { task_id: taskId }))
    taskId = taskIdFrom(task) || taskId
  }
  const exportId = exportIdFrom(task)
  if (!exportId) throw new Error('Tripo export succeeded without an export_id')
  const exported = await callMcpTool(port, 'tripo_get_model_export', { export_id: exportId })
  const downloadUrl =
    exported?.download_url ||
    exported?.export?.download_url ||
    exported?.asset?.download_url ||
    exported?.file?.download_url
  if (typeof downloadUrl !== 'string' || !downloadUrl) {
    throw new Error('Tripo export has no download_url')
  }
  return { exportId, downloadUrl, taskId: taskIdFrom(task) || null }
}

export function createTripoTools({ port, workspace, getPreferredFormat = () => 'glb', logger = console }) {
  const workspaceTools = {
    name: 'tripo_workspace_list',
    description: 'List model and image files in the shared 3D workspace. Use the returned absolute paths with Blender or other local MCP tools.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: jsonOutput('Workspace files and their absolute paths.'),
    timeoutMs: 15_000,
    isConcurrencySafe: () => true,
    async execute() {
      return workspace.listFiles()
    },
  }

  const saveTool = {
    name: 'tripo_save_to_workspace',
    description: 'Download an http(s) URL, such as a Tripo model_url or image URL, into the shared 3D workspace and return its absolute path. For completed Tripo models, prefer tripo_download_model so the user\'s preferred format is applied; this tool saves the URL as-is.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        url: { type: 'string', description: 'Signed or public http/https download URL.' },
        name: { type: 'string', description: 'Optional safe file name; the extension is inferred from the URL or content type when omitted.' },
      },
      required: ['url'],
    },
    output: jsonOutput('The saved file name, absolute path, size and kind.'),
    timeoutMs: 180_000,
    async execute(args) {
      const input = requireObject(args)
      if (typeof input.url !== 'string' || !input.url.trim()) {
        throw new Error('url 必须是非空字符串 / url must be a non-empty string')
      }
      return workspace.saveUrl(input.url.trim(), typeof input.name === 'string' ? input.name : undefined)
    },
  }

  const uploadTool = {
    name: 'tripo_upload_image',
    description: 'Upload one local PNG/JPEG/WebP image to the connected Tripo Studio account and return an image_key for tripo_image_to_model. This creates an upload grant and performs the signed PUT; it does not generate a model or spend credits.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        path: { type: 'string', description: 'Absolute path to a local PNG, JPEG or WebP file.' },
        content_type: {
          type: 'string',
          enum: ['image/png', 'image/jpeg', 'image/webp'],
          description: 'Optional MIME type; inferred from the extension when omitted.',
        },
      },
      required: ['path'],
    },
    output: jsonOutput('The Tripo upload object key and metadata. Pass object_key as image_key to tripo_image_to_model.'),
    timeoutMs: 120_000,
    async execute(args) {
      const input = requireObject(args)
      if (typeof input.path !== 'string' || !input.path.trim()) {
        throw new Error('path 必须是非空字符串 / path must be a non-empty string')
      }
      const uploaded = await uploadImage(port, input.path, input.content_type)
      logger.log(`[tripo-mcp] uploaded image ${uploaded.size_bytes} bytes to ${uploaded.upload_host}`)
      return uploaded
    },
  }

  const generateTool = {
    name: 'tripo_generate_from_image',
    description: 'Upload a local image and submit a Tripo Studio image-to-model task. This spends Tripo credits and creates an asynchronous task; use it only when the user explicitly asks to generate from that image. Requires family/model_version/texture, and returns the task result plus the image_key and idempotency_key.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        path: { type: 'string', description: 'Absolute path to a local PNG, JPEG or WebP image.' },
        content_type: { type: 'string', enum: ['image/png', 'image/jpeg', 'image/webp'] },
        family: { type: 'string', enum: ['hd', 'smart_mesh'], description: 'Tripo model family.' },
        model_version: { type: 'string', description: 'Explicit Tripo model version, for example v3.1-20260211 or Nexus-v2.0-20260801.' },
        texture: { type: 'boolean', description: 'Generate textures with the model.' },
        idempotency_key: { type: 'string', description: 'Stable key for this intent. Omit to let the tool generate one; retain the returned key for recovery.' },
        face_limit: { type: 'integer', description: 'Requested face limit; the Tripo schema may clamp it by version and topology.' },
        quad: { type: 'boolean', description: 'Request quad topology where supported.' },
        pbr: { type: 'boolean', description: 'Generate PBR maps; requires texture=true.' },
        texture_quality: { type: 'string', enum: ['standard', 'detailed', 'extreme'], description: 'Texture detail tier.' },
        geometry_quality: { type: 'string', enum: ['standard', 'detailed'], description: 'HD geometry detail tier.' },
        generate_parts: { type: 'boolean', description: 'HD only; requires texture=false and segmentation_granularity.' },
        segmentation_granularity: { type: 'string', enum: ['simple', 'balanced', 'detailed'] },
        symmetry: { type: 'boolean', description: 'Smart Mesh only.' },
        delight: { type: 'boolean', description: 'Remove baked lighting; requires texture=true.' },
      },
      required: ['path', 'family', 'model_version', 'texture'],
    },
    output: jsonOutput('The Tripo task response plus the uploaded image_key and the idempotency key used.'),
    timeoutMs: 180_000,
    async execute(args) {
      const input = requireObject(args)
      if (typeof input.path !== 'string' || !input.path.trim()) {
        throw new Error('path 必须是非空字符串 / path must be a non-empty string')
      }
      if (input.family !== 'hd' && input.family !== 'smart_mesh') {
        throw new Error('family 必须是 hd 或 smart_mesh / family must be hd or smart_mesh')
      }
      if (typeof input.model_version !== 'string' || !input.model_version.trim()) {
        throw new Error('model_version 必须是非空字符串 / model_version must be a non-empty string')
      }
      if (typeof input.texture !== 'boolean') {
        throw new Error('texture 必须是布尔值 / texture must be a boolean')
      }
      const uploaded = await uploadImage(port, input.path, input.content_type)
      const idempotencyKey = optionalString(input, 'idempotency_key') || `dsh-${crypto.randomUUID()}`
      const call = {
        idempotency_key: idempotencyKey,
        image_key: uploaded.object_key,
        family: input.family,
        model_version: input.model_version.trim(),
        texture: input.texture,
      }
      const faceLimit = optionalInteger(input, 'face_limit')
      if (faceLimit !== undefined) call.face_limit = faceLimit
      const quad = optionalBoolean(input, 'quad')
      if (quad !== undefined) call.quad = quad
      const geometryQuality = optionalString(input, 'geometry_quality')
      if (geometryQuality !== undefined) call.geometry_quality = geometryQuality
      const generateParts = optionalBoolean(input, 'generate_parts')
      if (generateParts !== undefined) call.generate_parts = generateParts
      const segmentation = optionalString(input, 'segmentation_granularity')
      if (segmentation !== undefined) call.segmentation_granularity = segmentation
      const symmetry = optionalBoolean(input, 'symmetry')
      if (symmetry !== undefined) call.symmetry = symmetry
      if (input.texture) {
        const pbr = optionalBoolean(input, 'pbr')
        if (pbr !== undefined) call.pbr = pbr
        const textureQuality = optionalString(input, 'texture_quality')
        if (textureQuality !== undefined) call.texture_quality = textureQuality
        const delight = optionalBoolean(input, 'delight')
        if (delight !== undefined) call.delight = delight
      }
      const result = await callMcpTool(port, 'tripo_image_to_model', call)
      logger.log(`[tripo-mcp] submitted image_to_model task with key ${idempotencyKey}`)
      return { ...result, image_key: uploaded.object_key, idempotency_key: idempotencyKey, uploaded_image: uploaded }
    },
  }

  const downloadTool = {
    name: 'tripo_download_model',
    description: 'Download a completed Tripo model into the shared 3D workspace using the user\'s preferred format. If the native model_url already matches, it saves that file; otherwise it submits tripo_export_model (which may require plan quota), polls, and saves the export. On export failure it falls back to the native format unless fallback=false. Use after a model task reaches success.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        model_id: { type: 'string', description: 'Owned personal Studio model UUID from a successful model task or tripo_list_model_assets.' },
        format: { type: 'string', enum: DOWNLOAD_FORMATS, description: 'Optional one-off format; defaults to the preferred download format in Studio settings.' },
        name: { type: 'string', description: 'Optional file name stem; the final extension follows the actual native or exported file.' },
        fallback: { type: 'boolean', description: 'Fall back to the native format when export fails (default true).' },
      },
      required: ['model_id'],
    },
    output: jsonOutput('The saved file, requested and native formats, whether an export was used, and any fallback warning.'),
    timeoutMs: 300_000,
    isConcurrencySafe: () => false,
    async execute(args) {
      const input = requireObject(args)
      if (typeof input.model_id !== 'string' || !input.model_id.trim()) {
        throw new Error('model_id 必须是非空字符串 / model_id must be a non-empty string')
      }
      const format = optionalString(input, 'format') || getPreferredFormat()
      if (!DOWNLOAD_FORMATS.includes(format)) {
        throw new Error(`不支持的下载格式 / Unsupported download format: ${format}`)
      }
      const modelId = input.model_id.trim()
      const requestedName = optionalString(input, 'name')
      const name = requestedName
        ? requestedName
            .replace(/\.[^./\\]+$/, '')
            .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
            .trim() || undefined
        : undefined
      const fallback = input.fallback !== false
      const asset = await callMcpTool(port, 'tripo_get_model_asset', { model_id: modelId })
      const nativeUrl = modelUrlFromAsset(asset)
      if (!nativeUrl) throw new Error('Tripo model asset has no model_url')
      const nativeFormat = formatFromUrl(nativeUrl)
      if (nativeFormat === format) {
        const file = await workspace.saveUrl(nativeUrl, name)
        return { model_id: modelId, requested_format: format, native_format: nativeFormat, exported: false, file }
      }
      try {
        const exported = await exportDownloadUrl(port, modelId, format, name)
        const file = await workspace.saveUrl(exported.downloadUrl, name)
        return {
          model_id: modelId,
          requested_format: format,
          native_format: nativeFormat || null,
          exported: true,
          export_id: exported.exportId,
          task_id: exported.taskId,
          file,
        }
      } catch (error) {
        if (!fallback) throw error
        let fallbackUrl = nativeUrl
        try {
          const fresh = await callMcpTool(port, 'tripo_get_model_asset', { model_id: modelId })
          fallbackUrl = modelUrlFromAsset(fresh) || fallbackUrl
        } catch {}
        const file = await workspace.saveUrl(fallbackUrl, name)
        return {
          model_id: modelId,
          requested_format: format,
          native_format: nativeFormat || null,
          exported: false,
          fallback: true,
          warning: `导出 ${format} 失败，已保存原生格式 / Export to ${format} failed; saved the native file instead: ${error.message}`,
          file,
        }
      }
    },
  }

  return [uploadTool, generateTool, workspaceTools, saveTool, downloadTool]
}

export function registerTripoTools(toolCtx, tools) {
  const disposers = []
  try {
    for (const tool of tools) disposers.push(toolCtx.tools.register(tool))
  } catch (error) {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {}
    }
    throw error
  }
  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {}
    }
  }
}
