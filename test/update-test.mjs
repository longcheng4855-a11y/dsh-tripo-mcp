import assert from 'node:assert/strict'
import {
  compareVersions,
  createUpdateChecker,
  isNewer,
  normalizeVersion,
  selectReleaseAsset,
} from '../update.mjs'

const REPO = 'longcheng4855-a11y/dsh-tripo-mcp'

function release(version, { assetHost = 'https://github.com' } = {}) {
  return {
    tag_name: `v${version}`,
    html_url: `https://github.com/${REPO}/releases/tag/v${version}`,
    published_at: '2026-12-02T00:00:00Z',
    assets: [
      {
        name: `dsh-tripo-mcp-${version}.tgz`,
        browser_download_url: `${assetHost}/${REPO}/releases/download/v${version}/dsh-tripo-mcp-${version}.tgz`,
        size: 1024,
      },
    ],
  }
}

function mockFetch(body, { ok = true, status = 200 } = {}) {
  const calls = []
  const impl = async (url, options) => {
    calls.push({ url, options })
    return {
      ok,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
    }
  }
  impl.calls = calls
  return impl
}

assert.deepEqual(normalizeVersion('v1.2.3')?.parts, [1, 2, 3])
assert.deepEqual(normalizeVersion('1.2')?.parts, [1, 2, 0])
assert.equal(normalizeVersion('latest'), null)
assert.equal(compareVersions('1.2.0', '1.2.0'), 0)
assert.equal(compareVersions('v1.3.0', '1.2.9'), 1)
assert.equal(compareVersions('1.2.9', '1.3.0'), -1)
assert.equal(isNewer('1.2.1', '1.2.0'), true)
assert.equal(isNewer('1.2.0', '1.2.0'), false)
console.log('ok update versions')

const selected = selectReleaseAsset(release('1.2.1'), REPO)
assert.equal(selected?.version, '1.2.1')
assert.equal(selected?.assetName, 'dsh-tripo-mcp-1.2.1.tgz')
assert.equal(selectReleaseAsset(release('1.2.1', { assetHost: 'https://evil.example' }), REPO), null)
assert.equal(selectReleaseAsset({ tag_name: 'not-a-version', assets: [] }, REPO), null)
console.log('ok update asset validation')

const newer = mockFetch(release('1.2.1'))
const checker = createUpdateChecker({
  currentVersion: '1.2.0',
  fetchImpl: newer,
  logger: { log() {}, warn() {} },
})
const first = checker.check()
const second = checker.check()
assert.equal(first, second, 'parallel checks share one request')
const available = await first
assert.equal(newer.calls.length, 1)
assert.equal(available.available, true)
assert.equal(available.latest?.version, '1.2.1')
assert.equal(available.current, '1.2.0')
assert.equal(available.checking, false)
assert.equal(available.error, null)
assert.equal(available.latest?.assetUrl, undefined, 'snapshot does not expose the asset URL')
assert.equal(
  checker.latestRelease()?.assetUrl,
  `https://github.com/${REPO}/releases/download/v1.2.1/dsh-tripo-mcp-1.2.1.tgz`,
  'Host-only accessor keeps the install spec',
)
assert.equal(checker.latestRelease()?.version, '1.2.1')
console.log('ok update available check')

const current = createUpdateChecker({
  currentVersion: '1.2.1',
  fetchImpl: mockFetch(release('1.2.1')),
  logger: { log() {}, warn() {} },
})
const upToDate = await current.check()
assert.equal(upToDate.available, false)
console.log('ok update up-to-date check')

const broken = createUpdateChecker({
  currentVersion: '1.2.0',
  fetchImpl: mockFetch({ message: 'rate limited' }, { ok: false, status: 403 }),
  logger: { log() {}, warn() {} },
})
const failed = await broken.check()
assert.equal(failed.available, false)
assert.match(failed.error, /403/)
console.log('ok update check failure is non-fatal')

console.log('all update checks passed')
