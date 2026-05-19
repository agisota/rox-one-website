/**
 * Build-time GitHub Releases fetch. Replaces Gatsby's onPreBootstrap +
 * .cache/rox-release.json shuffle with a single top-level-await module
 * that imports cleanly anywhere — pages, endpoints, OG image generator.
 *
 * Network failures fall back to hardcoded defaults so a transient GitHub
 * outage cannot kill a deploy.
 */

export interface ReleaseSummary {
    version: string
    stars: number
    releases: ReleaseEntry[]
}

export interface ReleaseEntry {
    id: number
    tag: string
    name: string
    publishedAt: string
    bodyMarkdown: string
    bodyText: string
    htmlUrl: string
}

const FALLBACK_VERSION = 'v1.0.0-rc.7'

function stripMarkdown(md: string, limit = 320): string {
    return md
        .replace(/```[\s\S]*?```/g, '')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[#>*\-+]\s+/gm, '')
        .replace(/[*_~]+/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, limit)
}

/**
 * Parse a GitHub-style release body into a structured changelog card.
 *
 * Recognized patterns:
 *   - "## What's Changed" / "## Highlights" section with bullets → highlights[]
 *   - `* word: text by @user in https://github.com/.../pull/123` → entries with prId
 *   - "## New Contributors" + "**Full Changelog**" tail — trimmed
 *
 * Returns:
 *   highlights:  best-effort plain-language list of changes (max 6)
 *   prs:         pull-request numbers referenced in the body
 *   contributors:list of @handles from "New Contributors"
 *   fullChangelogUrl: link to the GitHub compare view if present
 *
 * Falls back to a single-bullet summary if the body is unstructured.
 */
export interface ParsedReleaseBody {
    highlights: string[]
    prs: number[]
    contributors: string[]
    fullChangelogUrl: string | null
}

export function parseReleaseBody(body: string): ParsedReleaseBody {
    if (!body) {
        return { highlights: [], prs: [], contributors: [], fullChangelogUrl: null }
    }

    const lines = body.split(/\r?\n/)

    // Collect PR numbers from any github.com/.../pull/N URL.
    const prSet = new Set<number>()
    const prRe = /github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)/g
    for (const line of lines) {
        let m: RegExpExecArray | null
        while ((m = prRe.exec(line)) !== null) {
            prSet.add(parseInt(m[1], 10))
        }
    }

    // Pull bullets from the body, prefer a section called "What's Changed",
    // "Highlights", "Changes", or take the first contiguous bullet list.
    const bullets: string[] = []
    let inWantedSection = false
    let inContributors = false
    const contributors = new Set<string>()
    let fullChangelogUrl: string | null = null

    for (const rawLine of lines) {
        const line = rawLine.trim()
        // Section heading detection
        if (/^#{2,3}\s+/.test(line)) {
            const title = line.replace(/^#{2,3}\s+/, '').toLowerCase()
            inWantedSection = /what.s changed|highlights|changes|added/i.test(title)
            inContributors = /new contributors|contributors/i.test(title)
            continue
        }
        // Full changelog tail
        const fc = line.match(/\*\*Full Changelog\*\*:\s*(\S+)/)
        if (fc) {
            fullChangelogUrl = fc[1]
            continue
        }
        // Contributor lines like "* @username made their first contribution in ..."
        if (inContributors) {
            const handle = line.match(/@([a-zA-Z0-9_-]+)/)
            if (handle) contributors.add(handle[1])
            continue
        }
        // Bullets — keep if we're in a wanted section, or if we haven't found one yet
        if (/^[*\-+]\s+/.test(line) && (inWantedSection || bullets.length === 0)) {
            const cleaned = line
                .replace(/^[*\-+]\s+/, '')
                // Drop "by @user in https://github.com/.../pull/N" suffix
                .replace(/\s+by\s+@[a-zA-Z0-9_-]+\s+in\s+\S+/g, '')
                // Drop bare PR URLs
                .replace(/https?:\/\/github\.com\/\S+\/pull\/\d+/g, '')
                // Drop the conventional-commit prefix "feat:" / "fix:" etc.
                .replace(/^(feat|fix|chore|refactor|docs|test|ci|build|perf|style|revert)(\([^)]+\))?:\s*/i, '')
                .replace(/\s{2,}/g, ' ')
                .trim()
            if (cleaned && cleaned.length > 3) bullets.push(cleaned)
        }
    }

    return {
        highlights: bullets.slice(0, 6),
        prs: Array.from(prSet).sort((a, b) => a - b),
        contributors: Array.from(contributors),
        fullChangelogUrl,
    }
}

async function safeJson<T>(url: string): Promise<T | null> {
    try {
        const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
        return res.ok ? ((await res.json()) as T) : null
    } catch {
        return null
    }
}

let cached: ReleaseSummary | null = null

export async function getReleaseSummary(): Promise<ReleaseSummary> {
    if (cached) return cached
    if (!import.meta.env.PROD) {
        // Dev mode — don't hammer GitHub; serve fallback data.
        cached = { version: FALLBACK_VERSION, stars: 0, releases: [] }
        return cached
    }

    interface RawRelease {
        id: number
        tag_name?: string
        name?: string | null
        published_at?: string
        body?: string | null
        html_url?: string
    }
    interface RawRepo {
        stargazers_count?: number
    }

    const [latest, repo, list] = await Promise.all([
        safeJson<RawRelease>(
            'https://api.github.com/repos/agisota/rox-one-terminal/releases/latest',
        ),
        safeJson<RawRepo>('https://api.github.com/repos/agisota/rox-one-terminal'),
        safeJson<RawRelease[]>(
            'https://api.github.com/repos/agisota/rox-one-terminal/releases?per_page=10',
        ),
    ])

    const releases = (list ?? []).map((r): ReleaseEntry => {
        const body = r.body ?? ''
        return {
            id: r.id,
            tag: r.tag_name ?? '',
            name: r.name?.trim() || r.tag_name || '',
            publishedAt: r.published_at ?? '',
            bodyMarkdown: body,
            bodyText: stripMarkdown(body),
            htmlUrl: r.html_url ?? '',
        }
    })

    cached = {
        version: latest?.tag_name ?? FALLBACK_VERSION,
        stars: typeof repo?.stargazers_count === 'number' ? repo.stargazers_count : 0,
        releases,
    }
    return cached
}

/**
 * Download URLs for each platform's binary. GitHub Releases'
 * `…/releases/latest/download/<asset-name>` always redirects to the most
 * recent release's asset of that name, so these don't need updating per
 * release.
 *
 * Filename convention: `ROX-ONE-<arch>.<ext>` — the extension already
 * identifies the platform (.dmg = macOS, .AppImage = Linux, .exe = Windows)
 * so a `linux-` or `win-` prefix would be redundant. Matches what
 * electron-builder emits in agisota/rox-one-terminal:apps/electron/
 * electron-builder.yml (`artifactName: "ROX-ONE-${arch}.${ext}"`).
 *
 * Linux .AppImage and Windows .exe land on the release via the
 * release-all-platforms workflow (tag-push triggered in the product repo).
 */
export const URLS = {
    mac: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-arm64.dmg',
    linux: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x64.AppImage',
    windows: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x64.exe',
} as const

/**
 * Top-level GitHub releases page — used by JSON-LD downloadUrl since
 * the product is multi-platform; pointing at one binary would mislead
 * structured-data consumers.
 */
export const RELEASES_PAGE = 'https://github.com/agisota/rox-one-terminal/releases/latest' as const

/**
 * Live release manifest from the Cloudflare release-feed worker. This is the
 * branded source of truth — Astro pages prefer this over GitHub-direct URLs
 * for trust metadata (SHA-256, byte-exact size, filename). Same shape as the
 * publish-manifest CI job emits at release time.
 */
const MANIFEST_URL = 'https://app.rox.one/electron/latest/manifest.json' as const

export interface DownloadBinary {
    platform: 'darwin-arm64' | 'linux-x64' | 'win32-x64'
    label: string                     // 'macOS Apple Silicon'
    filename: string                  // 'ROX-ONE-arm64.zip'
    url: string                       // canonical app.rox.one URL
    githubUrl: string                 // fallback github URL
    sizeBytes: number
    sizeHuman: string                 // '212.8 MB'
    sha256: string
    sha256Short: string               // first 8 chars
    signing: 'unsigned' | 'signed' | 'notarized'
}

export interface DownloadManifest {
    version: string
    buildTime: string
    binaries: DownloadBinary[]
}

// Hardcoded fallback — used when fetch fails at build time so a transient
// app.rox.one outage cannot kill a deploy. Update whenever the release
// pipeline cuts a new tag (today: v1.0.0-rc.7).
const FALLBACK_MANIFEST: DownloadManifest = {
    version: '1.0.0-rc.7',
    buildTime: '2026-05-17T08:25:47Z',
    binaries: [
        {
            platform: 'darwin-arm64',
            label: 'macOS Apple Silicon',
            filename: 'ROX-ONE-arm64.zip',
            url: 'https://app.rox.one/electron/latest/ROX-ONE-arm64.zip',
            githubUrl: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-arm64.zip',
            sizeBytes: 223145649,
            sizeHuman: '212.8 MB',
            sha256: 'efd684274cafa4d872f9df32d9244d64ad1980a70ac99fd67c55d77499599390',
            sha256Short: 'efd68427',
            signing: 'unsigned',
        },
        {
            platform: 'linux-x64',
            label: 'Linux x86_64',
            filename: 'ROX-ONE-x86_64.AppImage',
            url: 'https://app.rox.one/electron/latest/ROX-ONE-x86_64.AppImage',
            githubUrl: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x86_64.AppImage',
            sizeBytes: 220958896,
            sizeHuman: '210.7 MB',
            sha256: '8e38449ca82eddd998b23041c0a76037d0918d5f6b356c154d5b4661a7565524',
            sha256Short: '8e38449c',
            signing: 'unsigned',
        },
        {
            platform: 'win32-x64',
            label: 'Windows x64',
            filename: 'ROX-ONE-x64.exe',
            url: 'https://app.rox.one/electron/latest/ROX-ONE-x64.exe',
            githubUrl: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x64.exe',
            sizeBytes: 113742560,
            sizeHuman: '108.5 MB',
            sha256: '0750a82eda6ec5fb5409aa9095b680b662cf9cde0029aff93b8b8a6287d9d9a6',
            sha256Short: '0750a82e',
            signing: 'unsigned',
        },
    ],
}

function humanBytes(n: number): string {
    if (n <= 0) return '—'
    const units = ['B', 'KB', 'MB', 'GB']
    let v = n
    let i = 0
    while (v >= 1024 && i < units.length - 1) {
        v /= 1024
        i += 1
    }
    return `${v.toFixed(i >= 2 ? 1 : 0)} ${units[i]}`
}

const PLATFORM_LABELS: Record<DownloadBinary['platform'], string> = {
    'darwin-arm64': 'macOS Apple Silicon',
    'linux-x64': 'Linux x86_64',
    'win32-x64': 'Windows x64',
}

const GITHUB_DL = 'https://github.com/agisota/rox-one-terminal/releases/latest/download'

let manifestCache: DownloadManifest | null = null

/**
 * Fetch the canonical download manifest at build time. Falls back to baked-in
 * data if app.rox.one is unreachable so a deploy never breaks on transient
 * worker downtime. Cached for the lifetime of the build process.
 */
export async function getDownloadManifest(): Promise<DownloadManifest> {
    if (manifestCache) return manifestCache
    if (!import.meta.env.PROD) {
        manifestCache = FALLBACK_MANIFEST
        return manifestCache
    }

    interface RawManifest {
        version?: string
        build_time?: string
        binaries?: Record<string, {
            url?: string
            sha256?: string
            size?: number
            filename?: string
        }>
    }

    let raw: RawManifest | null = null
    try {
        const res = await fetch(MANIFEST_URL, { headers: { Accept: 'application/json' } })
        if (res.ok) raw = (await res.json()) as RawManifest
    } catch {
        // ignore — fallback used below
    }

    if (!raw || !raw.binaries) {
        manifestCache = FALLBACK_MANIFEST
        return manifestCache
    }

    const binaries: DownloadBinary[] = []
    for (const key of ['darwin-arm64', 'linux-x64', 'win32-x64'] as const) {
        const entry = raw.binaries[key]
        if (!entry || !entry.filename || !entry.sha256 || typeof entry.size !== 'number') {
            const fb = FALLBACK_MANIFEST.binaries.find((b) => b.platform === key)
            if (fb) binaries.push(fb)
            continue
        }
        binaries.push({
            platform: key,
            label: PLATFORM_LABELS[key],
            filename: entry.filename,
            url: entry.url ?? `https://app.rox.one/electron/latest/${entry.filename}`,
            githubUrl: `${GITHUB_DL}/${entry.filename}`,
            sizeBytes: entry.size,
            sizeHuman: humanBytes(entry.size),
            sha256: entry.sha256,
            sha256Short: entry.sha256.slice(0, 8),
            // We're still on unsigned RC baseline. When CI flips to signed
            // builds (see release-all-platforms.yml signing-status header),
            // mirror those flags through the manifest and flip these.
            signing: 'unsigned',
        })
    }

    manifestCache = {
        version: raw.version ?? FALLBACK_MANIFEST.version,
        buildTime: raw.build_time ?? FALLBACK_MANIFEST.buildTime,
        binaries,
    }
    return manifestCache
}

/**
 * Top-right nav targets. Internal routes are app-aware; the SIGN IN
 * target lands users on the product login (app.rox.one), matching the
 * install scripts' canonical domain. Keep this list short — the nav is
 * supposed to feel minimal, not eat the splash composition.
 */
export const NAV = {
    signIn: 'https://app.rox.one/login',
    changelog: '/changelog',
    codePlan: '/code-plan',
    forTeams: '/for-teams',
} as const
