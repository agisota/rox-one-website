/**
 * Live ROX.ONE release data.
 *
 * The production download page is intentionally grounded in app.rox.one, not
 * hardcoded GitHub "latest" redirects. GitHub Releases remain the artifact
 * store, while the Cloudflare release-feed worker exposes stable/beta manifests
 * and release notes in the exact shape consumed by the desktop updater.
 */

export type UpdateChannel = 'stable' | 'beta'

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
    channel?: UpdateChannel
}

export interface ReleaseNoteItem {
    version: string
    channel: UpdateChannel
    releasedAt: string
    title: string
    content: string
}

export interface ReleaseNotesFeed {
    version: string
    channel: UpdateChannel
    releasedAt: string
    releases: ReleaseNoteItem[]
}

export interface DownloadBinary {
    platform: 'darwin-arm64' | 'linux-x64' | 'win32-x64'
    label: string
    filename: string
    url: string
    githubUrl: string
    sizeBytes: number
    sizeHuman: string
    sha256: string
    sha256Short: string
    signing: 'unsigned' | 'signed' | 'notarized'
}

export interface DownloadManifest {
    version: string
    channel: UpdateChannel
    buildTime: string
    binaries: DownloadBinary[]
}

export const APP_FEED_BASE = 'https://app.rox.one/electron' as const
export const FEED_URLS = {
    stable: {
        manifest: `${APP_FEED_BASE}/stable/manifest.json`,
        releaseNotes: `${APP_FEED_BASE}/stable/release-notes.json`,
    },
    beta: {
        manifest: `${APP_FEED_BASE}/beta/manifest.json`,
        releaseNotes: `${APP_FEED_BASE}/beta/release-notes.json`,
    },
} as const

const STABLE_VERSION = '1.0.0'
const BETA_VERSION = '1.0.1-beta.2'

/** Static command-palette URLs. These route through stable channel aliases, so
 * they do not need per-release edits. */
export const URLS = {
    mac: `${APP_FEED_BASE}/stable/ROX-ONE-arm64.dmg`,
    linux: `${APP_FEED_BASE}/stable/ROX-ONE-x64.AppImage`,
    windows: `${APP_FEED_BASE}/stable/ROX-ONE-x64.exe`,
} as const

/** Human-facing release index. Binary download links stay on app.rox.one. */
export const RELEASES_PAGE = `${APP_FEED_BASE}/stable/manifest.json` as const

function stripMarkdown(md: string, limit = 640): string {
    return md
        .replace(/```[\s\S]*?```/g, '')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[#>*\-+]\s+/gm, '')
        .replace(/[\*_~]+/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, limit)
}

/**
 * Parse a release-note markdown body into a structured changelog card.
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
    const prSet = new Set<number>()
    const prRe = /github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)/g
    for (const line of lines) {
        let m: RegExpExecArray | null
        while ((m = prRe.exec(line)) !== null) {
            prSet.add(parseInt(m[1], 10))
        }
    }

    const bullets: string[] = []
    let inWantedSection = false
    let inContributors = false
    const contributors = new Set<string>()
    let fullChangelogUrl: string | null = null

    for (const rawLine of lines) {
        const line = rawLine.trim()
        if (/^#{2,3}\s+/.test(line)) {
            const title = line.replace(/^#{2,3}\s+/, '').toLowerCase()
            inWantedSection = /what.s changed|highlights|changes|added|features|improvements|bug fixes|fixes/i.test(
                title
            )
            inContributors = /new contributors|contributors/i.test(title)
            continue
        }
        const fc = line.match(/\*\*Full Changelog\*\*:\s*(\S+)/)
        if (fc) {
            fullChangelogUrl = fc[1]
            continue
        }
        if (inContributors) {
            const handle = line.match(/@([a-zA-Z0-9_-]+)/)
            if (handle) contributors.add(handle[1])
            continue
        }
        if (/^[*\-+]\s+/.test(line) && (inWantedSection || bullets.length === 0)) {
            const cleaned = line
                .replace(/^[*\-+]\s+/, '')
                .replace(/\s+by\s+@[a-zA-Z0-9_-]+\s+in\s+\S+/g, '')
                .replace(/https?:\/\/github\.com\/\S+\/pull\/\d+/g, '')
                .replace(/^(feat|fix|chore|refactor|docs|test|ci|build|perf|style|revert)(\([^)]+\))?:\s*/i, '')
                .replace(/\s{2,}/g, ' ')
                .trim()
            if (cleaned && cleaned.length > 3) bullets.push(cleaned)
        }
    }

    return {
        highlights: bullets.slice(0, 8),
        prs: Array.from(prSet).sort((a, b) => a - b),
        contributors: Array.from(contributors),
        fullChangelogUrl,
    }
}

async function safeJson<T>(url: string): Promise<T | null> {
    try {
        const res = await fetch(url, { headers: { Accept: 'application/json' } })
        return res.ok ? ((await res.json()) as T) : null
    } catch {
        return null
    }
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

const FALLBACK_NOTES: Record<UpdateChannel, ReleaseNotesFeed> = {
    stable: {
        version: STABLE_VERSION,
        channel: 'stable',
        releasedAt: '2026-05-19T08:48:00Z',
        releases: [
            {
                version: STABLE_VERSION,
                channel: 'stable',
                releasedAt: '2026-05-19T08:48:00Z',
                title: 'ROX.ONE v1.0.0',
                content: [
                    '# ROX.ONE v1.0.0',
                    '',
                    '## Features',
                    '- Stable release channel with live manifests on app.rox.one.',
                    '- Background desktop update downloads and in-app release notes feed.',
                    '',
                    '## Improvements',
                    '- ROX.ONE download page now points at the stable Cloudflare release feed.',
                ].join('\n'),
            },
        ],
    },
    beta: {
        version: BETA_VERSION,
        channel: 'beta',
        releasedAt: '2026-05-19T11:18:28Z',
        releases: [
            {
                version: BETA_VERSION,
                channel: 'beta',
                releasedAt: '2026-05-19T11:18:28Z',
                title: 'ROX.ONE v1.0.1-beta.2',
                content: [
                    '# ROX.ONE v1.0.1-beta.2',
                    '',
                    '## Features',
                    '- Early beta channel for users who opt in to new builds before stable.',
                ].join('\n'),
            },
        ],
    },
}

const FALLBACK_MANIFESTS: Record<UpdateChannel, DownloadManifest> = {
    stable: {
        version: STABLE_VERSION,
        channel: 'stable',
        buildTime: '2026-05-19T08:48:00Z',
        binaries: [
            {
                platform: 'darwin-arm64',
                label: 'macOS Apple Silicon',
                filename: 'ROX-ONE-arm64.zip',
                url: `${APP_FEED_BASE}/stable/ROX-ONE-arm64.zip`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${STABLE_VERSION}/ROX-ONE-arm64.zip`,
                sizeBytes: 223157759,
                sizeHuman: '212.8 MB',
                sha256: '170454459e90ef1c50aec61bfd7d1656cb75ed51ece3c18ffefa061394222db2',
                sha256Short: '17045445',
                signing: 'unsigned',
            },
            {
                platform: 'linux-x64',
                label: 'Linux x86_64',
                filename: 'ROX-ONE-x86_64.AppImage',
                url: `${APP_FEED_BASE}/stable/ROX-ONE-x86_64.AppImage`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${STABLE_VERSION}/ROX-ONE-x86_64.AppImage`,
                sizeBytes: 220979838,
                sizeHuman: '210.7 MB',
                sha256: 'c3fbd110be339be7ee0dcf0909e1af5a1b72adf6b9f14c06ea19323906b9d48f',
                sha256Short: 'c3fbd110',
                signing: 'unsigned',
            },
            {
                platform: 'win32-x64',
                label: 'Windows x64',
                filename: 'ROX-ONE-x64.exe',
                url: `${APP_FEED_BASE}/stable/ROX-ONE-x64.exe`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${STABLE_VERSION}/ROX-ONE-x64.exe`,
                sizeBytes: 113753528,
                sizeHuman: '108.5 MB',
                sha256: 'd2407c301ebe969f2d1e6990254a8616d62b1e5e5be72eb39162a20675669a8a',
                sha256Short: 'd2407c30',
                signing: 'unsigned',
            },
        ],
    },
    beta: {
        version: BETA_VERSION,
        channel: 'beta',
        buildTime: '2026-05-19T11:18:28Z',
        binaries: [
            {
                platform: 'darwin-arm64',
                label: 'macOS Apple Silicon',
                filename: 'ROX-ONE-arm64.zip',
                url: `${APP_FEED_BASE}/beta/ROX-ONE-arm64.zip`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${BETA_VERSION}/ROX-ONE-arm64.zip`,
                sizeBytes: 223157989,
                sizeHuman: '212.8 MB',
                sha256: 'c36267d90eb50606639aa76d6737dcdccdeb0838283c5db6a94e1e6954f21871',
                sha256Short: 'c36267d9',
                signing: 'unsigned',
            },
            {
                platform: 'linux-x64',
                label: 'Linux x86_64',
                filename: 'ROX-ONE-x86_64.AppImage',
                url: `${APP_FEED_BASE}/beta/ROX-ONE-x86_64.AppImage`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${BETA_VERSION}/ROX-ONE-x86_64.AppImage`,
                sizeBytes: 220980011,
                sizeHuman: '210.7 MB',
                sha256: '5675cd9e78c726721c0a5842b9817273baf42293456a520ce6ddbb4a83d35754',
                sha256Short: '5675cd9e',
                signing: 'unsigned',
            },
            {
                platform: 'win32-x64',
                label: 'Windows x64',
                filename: 'ROX-ONE-x64.exe',
                url: `${APP_FEED_BASE}/beta/ROX-ONE-x64.exe`,
                githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${BETA_VERSION}/ROX-ONE-x64.exe`,
                sizeBytes: 113753715,
                sizeHuman: '108.5 MB',
                sha256: '7246a9c5bc703d96951cc048c976e488d77e515c710d724cfe25c65413850e22',
                sha256Short: '7246a9c5',
                signing: 'unsigned',
            },
        ],
    },
}

const manifestCache: Partial<Record<UpdateChannel, DownloadManifest>> = {}
const notesCache: Partial<Record<UpdateChannel, ReleaseNotesFeed>> = {}
let summaryCache: ReleaseSummary | null = null

interface RawManifest {
    version?: string
    channel?: UpdateChannel
    build_time?: string
    binaries?: Record<
        string,
        {
            url?: string
            sha256?: string
            size?: number
            filename?: string
        }
    >
}

function normalizeManifest(raw: RawManifest | null, channel: UpdateChannel): DownloadManifest {
    if (!raw || !raw.binaries) return FALLBACK_MANIFESTS[channel]

    const fallback = FALLBACK_MANIFESTS[channel]
    const binaries: DownloadBinary[] = []

    for (const key of ['darwin-arm64', 'linux-x64', 'win32-x64'] as const) {
        const entry = raw.binaries[key]
        const fb = fallback.binaries.find((b) => b.platform === key)!
        if (!entry || !entry.filename || !entry.sha256 || typeof entry.size !== 'number') {
            binaries.push(fb)
            continue
        }
        binaries.push({
            platform: key,
            label: PLATFORM_LABELS[key],
            filename: entry.filename,
            url: entry.url ?? `${APP_FEED_BASE}/${channel}/${entry.filename}`,
            githubUrl: `https://github.com/agisota/rox-one-terminal/releases/download/v${
                raw.version ?? fallback.version
            }/${entry.filename}`,
            sizeBytes: entry.size,
            sizeHuman: humanBytes(entry.size),
            sha256: entry.sha256,
            sha256Short: entry.sha256.slice(0, 8),
            signing: 'unsigned',
        })
    }

    return {
        version: raw.version ?? fallback.version,
        channel: raw.channel === 'beta' ? 'beta' : channel,
        buildTime: raw.build_time ?? fallback.buildTime,
        binaries,
    }
}

export async function getDownloadManifest(channel: UpdateChannel = 'stable'): Promise<DownloadManifest> {
    if (manifestCache[channel]) return manifestCache[channel]!
    if (!import.meta.env.PROD) {
        manifestCache[channel] = FALLBACK_MANIFESTS[channel]
        return manifestCache[channel]!
    }

    const raw = await safeJson<RawManifest>(FEED_URLS[channel].manifest)
    manifestCache[channel] = normalizeManifest(raw, channel)
    return manifestCache[channel]!
}

export async function getDownloadManifests(): Promise<Record<UpdateChannel, DownloadManifest>> {
    const [stable, beta] = await Promise.all([getDownloadManifest('stable'), getDownloadManifest('beta')])
    return { stable, beta }
}

export async function getReleaseNotesFeed(channel: UpdateChannel = 'stable'): Promise<ReleaseNotesFeed> {
    if (notesCache[channel]) return notesCache[channel]!
    if (!import.meta.env.PROD) {
        notesCache[channel] = FALLBACK_NOTES[channel]
        return notesCache[channel]!
    }

    const raw = await safeJson<ReleaseNotesFeed>(FEED_URLS[channel].releaseNotes)
    notesCache[channel] = raw?.releases?.length ? raw : FALLBACK_NOTES[channel]
    return notesCache[channel]!
}

function releaseHtmlUrl(version: string): string {
    const tag = version.startsWith('v') ? version : `v${version}`
    return `https://github.com/agisota/rox-one-terminal/releases/tag/${tag}`
}

export async function getReleaseSummary(): Promise<ReleaseSummary> {
    if (summaryCache) return summaryCache
    const feed = await getReleaseNotesFeed('stable')
    const releases = feed.releases.map(
        (r, index): ReleaseEntry => ({
            id: index + 1,
            tag: r.version.startsWith('v') ? r.version : `v${r.version}`,
            name: r.title || `ROX.ONE v${r.version}`,
            publishedAt: r.releasedAt,
            bodyMarkdown: r.content,
            bodyText: stripMarkdown(r.content),
            htmlUrl: releaseHtmlUrl(r.version),
            channel: r.channel,
        })
    )

    summaryCache = {
        version: feed.version.startsWith('v') ? feed.version : `v${feed.version}`,
        stars: 0,
        releases,
    }
    return summaryCache
}

/**
 * Top-center nav targets. The SIGN IN target lands users on the product
 * login (app.rox.one). For doc routes, the constants point at the RU
 * (root) path; locale-aware variants live under `navHref()` below.
 *
 * Why keep both: the doc pages (/changelog, /code-plan, /for-teams,
 * and their /en/* mirrors) reference `NAV.changelog` etc. as strings.
 * Switching them all to a function call is a noisy refactor; the
 * locale helper exists for the Splash nav, where the active locale
 * is known at render time.
 */
export type NavLocale = 'ru' | 'en' | 'zh'

export const NAV = {
    signIn: 'https://app.rox.one/login',
    changelog: '/changelog',
    codePlan: '/code-plan',
    forTeams: '/for-teams',
} as const

export function navHref(key: 'changelog' | 'codePlan' | 'forTeams', locale: NavLocale): string {
    const path = NAV[key]
    if (locale === 'ru') return path
    return `/${locale}${path}`
}
