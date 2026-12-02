// Release checking for 3D MCP Studio.
//
// The Host checks GitHub once when the bundle activates (each Harness start)
// and the dashboard can force another check. Installation itself is delegated
// to the Harness plugin manager after the user confirms the update.
const DEFAULT_REPO = 'longcheng4855-a11y/dsh-tripo-mcp'
const REQUEST_TIMEOUT_MS = 15_000
const USER_AGENT = 'dsh-tripo-mcp-updater'

/** Parse a release tag such as `v1.2.3` into comparable numeric parts. */
export function normalizeVersion(value) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?(?:[-+].*)?$/.exec(String(value || '').trim())
  if (!match) return null
  const parts = [Number(match[1]), Number(match[2]), Number(match[3] || 0)]
  return { raw: parts.join('.'), parts }
}

/** Compare two release versions; returns -1, 0 or 1. */
export function compareVersions(left, right) {
  const a = normalizeVersion(left)
  const b = normalizeVersion(right)
  if (!a || !b) return 0
  for (let index = 0; index < 3; index += 1) {
    if (a.parts[index] !== b.parts[index]) return a.parts[index] > b.parts[index] ? 1 : -1
  }
  return 0
}

export function isNewer(latest, current) {
  return compareVersions(latest, current) > 0
}

/** Pick the tgz asset from a GitHub release and keep it on the canonical host. */
export function selectReleaseAsset(release, repo = DEFAULT_REPO) {
  const version = normalizeVersion(release?.tag_name)
  if (!version) return null
  const expectedName = `dsh-tripo-mcp-${version.raw}.tgz`
  const assets = Array.isArray(release?.assets) ? release.assets : []
  const asset = assets.find((entry) => entry.name === expectedName)
  if (!asset || typeof asset.browser_download_url !== 'string') return null
  const expectedPrefix = `https://github.com/${repo}/releases/download/`
  if (!asset.browser_download_url.startsWith(expectedPrefix)) return null
  return {
    version: version.raw,
    tag: String(release.tag_name),
    htmlUrl:
      typeof release.html_url === 'string' && release.html_url.startsWith('https://github.com/')
        ? release.html_url
        : null,
    publishedAt: typeof release.published_at === 'string' ? release.published_at : null,
    assetUrl: asset.browser_download_url,
    assetName: asset.name,
    assetSize: Number.isFinite(asset.size) ? asset.size : null,
  }
}

export async function fetchLatestRelease({
  repo = DEFAULT_REPO,
  fetchImpl = fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
  logger = console,
} = {}) {
  const url = `https://api.github.com/repos/${repo}/releases/latest`
  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': USER_AGENT,
    },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(`GitHub release check HTTP ${response.status}${text ? `: ${text.slice(0, 240)}` : ''}`)
  }
  const release = await response.json()
  const selected = selectReleaseAsset(release, repo)
  if (!selected) throw new Error('最新 Release 没有可安装的 dsh-tripo-mcp tgz')
  logger.log(`[tripo-mcp] latest release ${selected.tag} (${selected.assetName})`)
  return selected
}

export function createUpdateChecker({
  currentVersion,
  repo = DEFAULT_REPO,
  fetchImpl = fetch,
  logger = console,
} = {}) {
  const current = normalizeVersion(currentVersion)?.raw || String(currentVersion || '0.0.0')
  const state = {
    checking: false,
    checkedAt: 0,
    error: null,
    latest: null,
  }
  let pending = null

  function snapshot() {
    const latest = state.latest
    return {
      current,
      latest: latest
        ? {
            version: latest.version,
            tag: latest.tag,
            htmlUrl: latest.htmlUrl,
            publishedAt: latest.publishedAt,
            assetName: latest.assetName,
          }
        : null,
      available: Boolean(latest && isNewer(latest.version, current)),
      checking: state.checking,
      checkedAt: state.checkedAt,
      error: state.error,
      repo,
    }
  }

  /** Full latest release, including the download URL, for Host-only install use. */
  function latestRelease() {
    return state.latest ? { ...state.latest } : null
  }

  function check() {
    if (pending) return pending
    state.checking = true
    state.error = null
    pending = (async () => {
      try {
        const latest = await fetchLatestRelease({ repo, fetchImpl, logger })
        state.latest = latest
        state.checkedAt = Date.now()
        state.checking = false
        if (isNewer(latest.version, current)) {
          logger.log(`[tripo-mcp] update available: ${current} -> ${latest.version}`)
        }
        return snapshot()
      } catch (error) {
        state.error = error.message
        state.checkedAt = Date.now()
        state.checking = false
        logger.warn(`[tripo-mcp] update check failed: ${error.message}`)
        return snapshot()
      } finally {
        pending = null
      }
    })()
    return pending
  }

  return { check, snapshot, latestRelease, current }
}
