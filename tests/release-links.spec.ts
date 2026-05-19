import { expect, test, request } from '@playwright/test'

/**
 * Release-link smoke. Verifies that the public site can trust the same
 * app.rox.one feeds used by the Electron updater: stable, beta, release notes,
 * metadata YAML, install scripts, and binary URLs.
 */

const CHANNELS = [
    {
        channel: 'stable',
        manifest: 'https://app.rox.one/electron/stable/manifest.json',
        notes: 'https://app.rox.one/electron/stable/release-notes.json',
        yaml: [
            'https://app.rox.one/electron/stable/latest-mac.yml',
            'https://app.rox.one/electron/stable/latest.yml',
            'https://app.rox.one/electron/stable/latest-linux.yml',
        ],
    },
    {
        channel: 'beta',
        manifest: 'https://app.rox.one/electron/beta/manifest.json',
        notes: 'https://app.rox.one/electron/beta/release-notes.json',
        yaml: [
            'https://app.rox.one/electron/beta/beta-mac.yml',
            'https://app.rox.one/electron/beta/beta.yml',
            'https://app.rox.one/electron/beta/beta-linux.yml',
        ],
    },
] as const

const COMPATIBILITY_PATHS = [
    'https://app.rox.one/electron/latest/manifest.json',
    'https://app.rox.one/install-app.sh',
    'https://app.rox.one/install-app.ps1',
] as const

async function expectReachable(api: Awaited<ReturnType<typeof request.newContext>>, url: string) {
    let res = await api.head(url, { maxRedirects: 10, timeout: 30_000 })
    if (res.status() >= 400) {
        res = await api.get(url, {
            maxRedirects: 10,
            timeout: 30_000,
            headers: { Range: 'bytes=0-0' },
        })
    }
    expect(res.status(), `${url} → ${res.status()}`).toBeLessThan(400)
}

test.describe('release links + feeds', () => {
    for (const spec of CHANNELS) {
        test(`${spec.channel} manifest parses and points at app.rox.one binaries`, async () => {
            const api = await request.newContext()
            try {
                const res = await api.get(spec.manifest)
                expect(res.status(), `${spec.manifest} returned ${res.status()}`).toBe(200)
                const body = await res.json()

                expect(body.version, 'manifest.version').toMatch(/^\d+\.\d+\.\d+(?:-(?:beta|rc)\.\d+)?$/)
                expect(body.channel, 'manifest.channel').toBe(spec.channel)
                expect(body.binaries, 'manifest.binaries').toBeTruthy()

                for (const key of ['darwin-arm64', 'linux-x64', 'win32-x64']) {
                    const binary = body.binaries[key]
                    expect(binary, `manifest.binaries[${key}]`).toBeTruthy()
                    expect(binary.filename, `${key}.filename`).toMatch(/^ROX-ONE-/)
                    expect(binary.sha256, `${key}.sha256`).toMatch(/^[a-f0-9]{64}$/i)
                    expect(binary.size, `${key}.size`).toBeGreaterThan(1_000_000)
                    expect(binary.url, `${key}.url`).toMatch(
                        new RegExp(`^https://app\\.rox\\.one/electron/${spec.channel}/`)
                    )
                }
            } finally {
                await api.dispose()
            }
        })

        test(`${spec.channel} release notes parse`, async () => {
            const api = await request.newContext()
            try {
                const res = await api.get(spec.notes)
                expect(res.status(), `${spec.notes} returned ${res.status()}`).toBe(200)
                const body = await res.json()
                expect(body.channel).toBe(spec.channel)
                expect(body.version).toBeTruthy()
                expect(Array.isArray(body.releases)).toBe(true)
                expect(body.releases.length).toBeGreaterThan(0)
                expect(body.releases[0].content).toContain('##')
            } finally {
                await api.dispose()
            }
        })

        for (const url of spec.yaml) {
            test(`${spec.channel} metadata exists: ${url.split('/').pop()}`, async () => {
                const api = await request.newContext({ extraHTTPHeaders: { 'User-Agent': 'rox-one-website-tests' } })
                try {
                    await expectReachable(api, url)
                } finally {
                    await api.dispose()
                }
            })
        }

        test(`${spec.channel} binary URLs are reachable`, async () => {
            const api = await request.newContext({ extraHTTPHeaders: { 'User-Agent': 'rox-one-website-tests' } })
            try {
                const manifestRes = await api.get(spec.manifest)
                const manifest = await manifestRes.json()
                for (const key of ['darwin-arm64', 'linux-x64', 'win32-x64']) {
                    await expectReachable(api, manifest.binaries[key].url)
                }
            } finally {
                await api.dispose()
            }
        })
    }

    for (const url of COMPATIBILITY_PATHS) {
        test(`compatibility path works: ${url}`, async () => {
            const api = await request.newContext({ extraHTTPHeaders: { 'User-Agent': 'rox-one-website-tests' } })
            try {
                await expectReachable(api, url)
            } finally {
                await api.dispose()
            }
        })
    }
})
