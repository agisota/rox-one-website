import { expect, test, request } from '@playwright/test'

/**
 * Release-link smoke. Verifies that every link the site advertises as a
 * download actually returns a real binary (HTTP 200 after redirects) and
 * that the canonical manifest at app.rox.one parses + has the expected
 * shape.
 *
 * Runs in the same Playwright suite as smoke + a11y. Live network — if
 * app.rox.one or GitHub releases is down, this test fails loudly. That's
 * intentional: we want to know on every deploy whether downloads work
 * end-to-end, not at "user complained on Twitter" cadence.
 */

const MANIFEST_URL = 'https://app.rox.one/electron/latest/manifest.json'

const BINARY_PATHS: { label: string; url: string }[] = [
    { label: 'mac ROX-ONE-arm64.zip', url: 'https://app.rox.one/electron/latest/ROX-ONE-arm64.zip' },
    { label: 'mac ROX-ONE-arm64.dmg', url: 'https://app.rox.one/electron/latest/ROX-ONE-arm64.dmg' },
    { label: 'linux x86_64 AppImage',  url: 'https://app.rox.one/electron/latest/ROX-ONE-x86_64.AppImage' },
    { label: 'linux x64 AppImage alias', url: 'https://app.rox.one/electron/latest/ROX-ONE-x64.AppImage' },
    { label: 'windows x64 exe',        url: 'https://app.rox.one/electron/latest/ROX-ONE-x64.exe' },
    { label: 'install-app.sh',         url: 'https://app.rox.one/install-app.sh' },
    { label: 'install-app.ps1',        url: 'https://app.rox.one/install-app.ps1' },
]

const GITHUB_RELEASE_PATHS: { label: string; url: string }[] = [
    { label: 'github mac dmg',       url: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-arm64.dmg' },
    { label: 'github linux AppImage (x64 alias)', url: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x64.AppImage' },
    { label: 'github linux AppImage (x86_64)',    url: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x86_64.AppImage' },
    { label: 'github windows exe',   url: 'https://github.com/agisota/rox-one-terminal/releases/latest/download/ROX-ONE-x64.exe' },
]

test.describe('release links + manifest', () => {
    test('manifest.json parses and has all 3 platforms', async () => {
        const api = await request.newContext()
        try {
            const res = await api.get(MANIFEST_URL)
            expect(res.status(), `manifest fetch returned ${res.status()}`).toBe(200)
            const body = await res.json()

            expect(body, 'manifest body should be an object').toBeTruthy()
            expect(typeof body.version, 'manifest.version is a string').toBe('string')
            expect(body.version, 'manifest.version is non-empty').not.toBe('')

            expect(body.binaries, 'manifest.binaries is an object').toBeTruthy()
            for (const key of ['darwin-arm64', 'linux-x64', 'win32-x64']) {
                expect(body.binaries[key], `manifest.binaries["${key}"] exists`).toBeTruthy()
                expect(typeof body.binaries[key].filename, `${key}.filename is string`).toBe('string')
                expect(typeof body.binaries[key].sha256, `${key}.sha256 is string`).toBe('string')
                expect(body.binaries[key].sha256, `${key}.sha256 is 64 hex chars`).toMatch(/^[a-f0-9]{64}$/i)
                expect(typeof body.binaries[key].size, `${key}.size is number`).toBe('number')
                expect(body.binaries[key].size, `${key}.size > 1MB`).toBeGreaterThan(1_000_000)
                expect(typeof body.binaries[key].url, `${key}.url is string`).toBe('string')
                expect(body.binaries[key].url, `${key}.url is https://app.rox.one/...`).toMatch(/^https:\/\/app\.rox\.one\//)
            }
        } finally {
            await api.dispose()
        }
    })

    for (const { label, url } of BINARY_PATHS) {
        test(`worker proxies ${label} (200)`, async () => {
            const api = await request.newContext({ extraHTTPHeaders: { 'User-Agent': 'rox-one-website-tests' } })
            try {
                // HEAD avoids downloading hundreds of megabytes per binary.
                // Some hosts misbehave on HEAD (signed S3 URLs, in particular),
                // so fall back to a Range-limited GET if HEAD returns 4xx.
                let res = await api.head(url, { maxRedirects: 10, timeout: 30_000 })
                if (res.status() >= 400) {
                    res = await api.get(url, {
                        maxRedirects: 10,
                        timeout: 30_000,
                        headers: { Range: 'bytes=0-0' },
                    })
                }
                expect(res.status(), `${url} → ${res.status()}`).toBeLessThan(400)
            } finally {
                await api.dispose()
            }
        })
    }

    for (const { label, url } of GITHUB_RELEASE_PATHS) {
        test(`github mirror serves ${label} (200 after redirect)`, async () => {
            const api = await request.newContext({ extraHTTPHeaders: { 'User-Agent': 'rox-one-website-tests' } })
            try {
                // GitHub /releases/latest/download/... is a 302 to the asset's
                // signed S3 URL. The signed URL rejects HEAD but accepts a
                // Range-limited GET — that's what Playwright will follow.
                const res = await api.get(url, {
                    maxRedirects: 10,
                    timeout: 30_000,
                    headers: { Range: 'bytes=0-0' },
                })
                expect(res.status(), `${url} → ${res.status()}`).toBeLessThan(400)
            } finally {
                await api.dispose()
            }
        })
    }
})
