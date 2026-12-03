import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const exists = (file) => fs.existsSync(path.join(root, file))

/** Read the plain `var MESSAGES = { ... }` literal without a JS parser. */
function extractMessages(code) {
  const marker = 'var MESSAGES = '
  const markerAt = code.indexOf(marker)
  if (markerAt < 0) throw new Error('client.js has no MESSAGES literal')
  let start = markerAt + marker.length
  while (start < code.length && code[start] !== '{') start += 1
  let depth = 0
  let quote = null
  let escaped = false
  let end = start
  for (let index = start; index < code.length; index += 1) {
    const character = code[index]
    if (quote !== null) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === quote) quote = null
      continue
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character
      continue
    }
    if (character === '{') depth += 1
    else if (character === '}') {
      depth -= 1
      if (depth === 0) {
        end = index + 1
        break
      }
    }
  }
  return new Function(`return ${code.slice(start, end)}`)()
}

function flattenKeys(value, prefix = '') {
  return Object.entries(value).flatMap(([key, entry]) => {
    if (entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
      return flattenKeys(entry, `${prefix}${key}.`)
    }
    return [`${prefix}${key}`]
  })
}

let checks = 0
function check(name, fn) {
  try {
    fn()
    checks += 1
    console.log(`ok ${checks} - ${name}`)
  } catch (error) {
    console.error(`not ok - ${name}`)
    throw error
  }
}

const manifest = JSON.parse(read('package.json'))

check('manifest identity', () => {
  assert.equal(manifest.name, 'dsh-tripo-mcp')
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/)
  assert.equal(manifest.type, 'module')
})

check('bundle patch and client exports', () => {
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.dsh.client.immediately, true)
  assert.equal(manifest.exports['./client'], './client.js')
  assert.equal(manifest.exports['./icon'], './icon.svg')
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json')
  assert.ok(exists(manifest.dsh.bundle.patch))
})

check('runtime files are packaged', () => {
  for (const required of [
    'index.js',
    'bridge.mjs',
    'blender.mjs',
    'workspace.mjs',
    'settings.mjs',
    'tripo-tools.mjs',
    'update.mjs',
    'client.js',
    'cordis.patch.yml',
    'locale/*.json',
    'icon.svg',
    'skill',
    'README.md',
    'LICENSE',
  ]) {
    assert.ok(manifest.files.includes(required), `files[] is missing ${required}`)
  }
  for (const file of [
    'index.js',
    'bridge.mjs',
    'blender.mjs',
    'workspace.mjs',
    'settings.mjs',
    'tripo-tools.mjs',
    'update.mjs',
    'client.js',
    'cordis.patch.yml',
    'icon.svg',
    'README.md',
    'LICENSE',
  ]) {
    assert.ok(exists(file), `missing ${file}`)
  }
})

check('locales have display metadata', () => {
  for (const lang of ['en', 'zh']) {
    const locale = JSON.parse(read(`locale/${lang}.json`))
    assert.ok(locale.meta.title, `${lang} meta.title`)
    assert.ok(locale.meta.description, `${lang} meta.description`)
    assert.equal(locale.meta.detail, undefined, `${lang} meta.detail should fall back to README`)
  }
})

check('icon is self-contained SVG', () => {
  const svg = read('icon.svg')
  assert.match(svg, /^<svg\b/)
  assert.ok(!/<script\b/i.test(svg))
  assert.ok(!/<foreignObject\b/i.test(svg))
  assert.ok(Buffer.byteLength(svg) <= 256 * 1024)
})

check('bundle patch inserts the plugin row', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /- insert:/)
  assert.match(patch, /id: tripo-mcp/)
  assert.match(patch, /name: dsh-tripo-mcp/)
})

check('embedded skill and references exist', () => {
  const skill = read('skill/SKILL.md')
  assert.match(skill, /^---\r?\n/)
  assert.match(skill, /name: tripo-studio-mcp/)
  assert.match(skill, /description:/)
  for (const reference of [
    'account-and-safety.md',
    'credit-rules.md',
    'delivery.md',
    'generation.md',
    'model-processing.md',
    'recovery.md',
    'text-to-model-quality.md',
    'asset-reference-quality.md',
  ]) {
    assert.ok(exists(`skill/references/${reference}`), `missing skill reference ${reference}`)
  }
})

check('text-to-model quality guidance is present', () => {
  assert.match(read('index.js'), /Text-to-model quality/)
  assert.match(read('index.js'), /Reference-image quality/)
  assert.match(read('skill/SKILL.md'), /short noun phrase/)
  assert.match(read('skill/references/text-to-model-quality.md'), /A bare prompt/)
  assert.match(read('skill/references/asset-reference-quality.md'), /orthographic/i)
})

check('JavaScript files parse', () => {
  for (const file of ['index.js', 'bridge.mjs', 'blender.mjs', 'workspace.mjs', 'settings.mjs', 'tripo-tools.mjs', 'update.mjs', 'client.js']) {
    const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {
      cwd: root,
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, `${file}: ${result.stderr}`)
  }
})

const host = await import(pathToFileURL(path.join(root, 'index.js')).href)

check('host exports', () => {
  assert.equal(host.name, 'tripo-mcp')
  assert.deepEqual(host.inject, ['mcpManager'])
  assert.equal(host.version, manifest.version)
  assert.equal(typeof host.apply, 'function')
})

check('client locale messages are complete and collision-free', () => {
  const code = read('client.js')
  const messages = extractMessages(code)
  for (const lang of ['zh', 'en']) {
    assert.equal(typeof messages[lang].stateLabel, 'string', `${lang}.stateLabel must be a string`)
    assert.equal(typeof messages[lang].state, 'object', `${lang}.state must be the state-label map`)
    for (const key of [
      'expiredSignedIn',
      'tokenExpiredHint',
      'loginErrorTitle',
      'loginErrorHint',
      'mcpMissingHint',
      'mcpClosedHint',
      'mcpDisabledHint',
      'unknown',
      'errorLabel',
      'restartFailed',
      'proxySaved',
      'items',
      'authExpiredTitle',
      'blenderTitle',
      'blenderDetect',
      'blenderInstall',
      'blenderTest',
      'blenderLaunch',
      'workspaceTitle',
      'workspaceChoose',
      'workspaceOpen',
      'workspaceSaveUrl',
      'workspaceUpdated',
    ]) {
      assert.equal(typeof messages[lang][key], 'string', `${lang}.${key} must be a string`)
    }
  }
  assert.deepEqual(flattenKeys(messages.zh).sort(), flattenKeys(messages.en).sort())
  const used = new Set(
    [...code.matchAll(/\bt\.([A-Za-z][A-Za-z0-9_]*)/g)].map((match) => match[1]),
  )
  for (const key of used) {
    assert.ok(key in messages.zh, `client.js uses missing message key t.${key}`)
  }
  assert.match(code, /t\.stateLabel/)
  assert.doesNotMatch(code, /k: t\.state\b/)
})

check('client module registers the sidebar panel and main view', () => {
  const code = read('client.js')
  let payload
  const fakeWindow = {
    __ModuleLoader__: {
      load(value) {
        payload = value
      },
    },
  }
  new Function('window', code)(fakeWindow)
  assert.ok(payload, 'client did not call window.__ModuleLoader__.load')
  assert.equal(payload.id, 'dsh-tripo-mcp')

  const ReactStub = {
    createElement() {
      return {}
    },
    useState() {
      return [undefined, () => {}]
    },
    useEffect() {},
    useRef() {
      return { current: null }
    },
    useCallback(fn) {
      return fn
    },
  }
  const factory = payload.factory
  assert.equal(typeof factory, 'function')
  const clientModule = factory((id) => {
    assert.equal(id, 'react')
    return ReactStub
  })
  assert.deepEqual(clientModule.inject, ['slots'])

  const registered = []
  const ctx = {
    slots: {
      inject(name, callback) {
        assert.ok(name === 'sidebar.panellist' || name === 'main', `unexpected slot ${name}`)
        callback()
      },
      register(options, component) {
        registered.push({ options, component })
        return () => {}
      },
    },
  }
  clientModule.apply(ctx)

  const panel = registered.find((entry) => entry.options.name === 'sidebar.panellist')
  assert.ok(panel, 'sidebar.panellist registration')
  assert.equal(panel.options.id, 'tripo-mcp')

  const main = registered.find((entry) => entry.options.name === 'main')
  assert.ok(main, 'main registration')
  assert.equal(main.options.key, 'tripo-mcp')

  assert.equal(registered.length, 2)
})

check('primary buttons use theme contrast tokens', () => {
  const client = read('client.js')
  assert.match(client, /\.tp-btn-primary\{[^}]*var\(--dsw-alias-button-primary-fill/)
  assert.match(client, /\.tp-btn-primary\{[^}]*var\(--dsw-alias-label-primary-foreground/)
  assert.doesNotMatch(client, /\.tp-btn-primary\{[^}]*#fff/i)
})

check('panel themes and settings are present', () => {
  const client = read('client.js')
  for (const theme of ['pink', 'white', 'black']) {
    assert.match(client, new RegExp(`\\.tp-theme-${theme}\\{`))
  }
  assert.match(client, /settingsTitle/)
  assert.match(client, /settingsFormat/)
  assert.match(client, /blenderManual/)
  assert.match(client, /THEME_PALETTES/)
  assert.match(client, /style: rootThemeStyle/)
  assert.match(client, /settingsLocalOnly/)
})

check('bundled Blender runtime is packaged', () => {
  for (const file of ['vendor/uv.exe', 'vendor/uvx.exe', 'vendor/blender_mcp.py', 'vendor/COPYING-GPL-3.0.txt']) {
    assert.ok(exists(file), `missing ${file}`)
  }
  assert.ok(manifest.files.includes('vendor'), 'vendor is not in package files')
})

check('update flow has a bounded wait', () => {
  const client = read('client.js')
  assert.match(client, /serverUpdateInstalling/)
  assert.match(client, /Date\.now\(\) - startedAt > 60_000/)
  assert.match(client, /setUpdateInstallStale/)
})

console.log(`\n${checks} checks passed`)
