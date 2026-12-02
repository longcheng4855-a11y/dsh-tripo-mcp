// Persisted 3D MCP Studio preferences that are not part of the Tripo bridge
// settings: panel theme, preferred model download format and a manual Blender
// executable for machines where automatic detection cannot find it.
import fs from 'node:fs'
import path from 'node:path'

export const STUDIO_THEMES = ['pink', 'white', 'black', 'system']
export const MODEL_FORMATS = ['glb', 'fbx', 'obj', 'stl', 'usdz', '3mf']
export const DEFAULT_STUDIO_SETTINGS = {
  theme: 'system',
  preferredFormat: 'glb',
  blenderPath: '',
}

function cleanTheme(value) {
  return STUDIO_THEMES.includes(value) ? value : DEFAULT_STUDIO_SETTINGS.theme
}

function cleanFormat(value) {
  return MODEL_FORMATS.includes(value) ? value : DEFAULT_STUDIO_SETTINGS.preferredFormat
}

export function createStudioSettings({ tokenDir }) {
  const file = path.join(tokenDir, 'studio-settings.json')
  let cached = null

  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
      return {
        theme: cleanTheme(parsed?.theme),
        preferredFormat: cleanFormat(parsed?.preferredFormat),
        blenderPath:
          typeof parsed?.blenderPath === 'string' && parsed.blenderPath.trim() ? parsed.blenderPath.trim() : '',
      }
    } catch {
      return { ...DEFAULT_STUDIO_SETTINGS }
    }
  }

  function get() {
    if (!cached) cached = load()
    return { ...cached }
  }

  function update(patch) {
    const current = get()
    const next = {
      theme: patch && patch.theme !== undefined ? cleanTheme(patch.theme) : current.theme,
      preferredFormat:
        patch && patch.preferredFormat !== undefined ? cleanFormat(patch.preferredFormat) : current.preferredFormat,
      blenderPath:
        patch && patch.blenderPath !== undefined
          ? typeof patch.blenderPath === 'string'
            ? patch.blenderPath.trim()
            : ''
          : current.blenderPath,
    }
    fs.mkdirSync(tokenDir, { recursive: true })
    const tmp = `${file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 })
    fs.renameSync(tmp, file)
    cached = next
    return { ...next }
  }

  return { get, update, file }
}
