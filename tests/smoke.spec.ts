import { test, expect } from '@playwright/test'

test.describe('rox.one splash', () => {
    // `?lang-noredirect` pins the smoke suite to the RU root — without it,
    // Playwright's en-US default UA triggers the locale auto-detect redirect
    // to /en/, which breaks assertions that expect Russian-side selectors
    // (e.g. release-channel-card copy). Use /en/ etc. for locale-specific
    // suites.
    test.beforeEach(async ({ page }) => {
        await page.goto('/?lang-noredirect')
    })

    test('renders the ROXONE wordmark with all 6 letters', async ({ page }) => {
        await expect(page).toHaveTitle(/ROX\.ONE/)

        const wordmark = page.locator('h1.living-wordmark')
        await expect(wordmark).toBeVisible()
        await expect(wordmark).toHaveAttribute('aria-label', 'ROX.ONE')

        const letters = wordmark.locator('span.letter')
        await expect(letters).toHaveCount(6)
        await expect(wordmark).toHaveText('ROXONE')
    })

    test('three platform download buttons render with correct hrefs', async ({ page }) => {
        const mac = page.locator('a.dl-platform[data-platform="mac"]')
        const linux = page.locator('a.dl-platform[data-platform="linux"]')
        const windows = page.locator('a.dl-platform[data-platform="windows"]')

        await expect(mac).toBeVisible()
        await expect(linux).toBeVisible()
        await expect(windows).toBeVisible()

        // Primary buttons always point at the stable Cloudflare release-feed worker.
        await expect(mac).toHaveAttribute(
            'href',
            /^https:\/\/app\.rox\.one\/electron\/stable\/ROX-ONE-arm64\.(zip|dmg)$/
        )
        await expect(linux).toHaveAttribute(
            'href',
            /^https:\/\/app\.rox\.one\/electron\/stable\/ROX-ONE-(x86_64|x64)\.AppImage$/
        )
        await expect(windows).toHaveAttribute('href', /^https:\/\/app\.rox\.one\/electron\/stable\/ROX-ONE-x64\.exe$/)

        // Trust metadata surfaced in aria-label (size + SHA-256 short).
        await expect(mac).toHaveAttribute('aria-label', /apple silicon.*SHA-256/i)
        await expect(linux).toHaveAttribute('aria-label', /linux.*SHA-256/i)
        await expect(windows).toHaveAttribute('aria-label', /windows.*SHA-256/i)
    })

    test('stable and beta release cards are visible', async ({ page }) => {
        await expect(page.locator('.release-channel-card').first()).toContainText(/1\.0\.0/)
        await expect(page.locator('.release-channel-card-beta')).toContainText(/beta/i)
        await expect(page.locator('.release-channel-card-beta')).toContainText(/1\.0\.1-beta\.2/)
        await expect(page.locator('.release-channel-card-beta a').first()).toHaveAttribute(
            'href',
            /^https:\/\/app\.rox\.one\/electron\/beta\/ROX-ONE-arm64\.(zip|dmg)$/
        )
        // The unsigned-Apple-Developer-ID warning was removed in v3 polish.
        await expect(page.locator('.unsigned-warning')).toHaveCount(0)
    })

    test('site nav is centered (top-center, not top-right)', async ({ page }) => {
        // top-center contract: the nav's horizontal midpoint sits within ±60px
        // of the viewport's horizontal midpoint. Tolerant by intent — we don't
        // want this test to flake when the menu copy localizes to wider
        // strings, but we DO want it to fail if someone reverts to position:
        // fixed right: 1.75rem.
        const nav = page.locator('nav.site-nav')
        await expect(nav).toBeVisible()
        const viewport = page.viewportSize()!
        const box = await nav.boundingBox()
        if (!box) throw new Error('site-nav has no bounding box')
        const navMid = box.x + box.width / 2
        const viewMid = viewport.width / 2
        expect(Math.abs(navMid - viewMid)).toBeLessThan(60)
    })

    test('PWA manifest is linked and reachable', async ({ page, request }) => {
        const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
        expect(manifestHref).toBe('/manifest.webmanifest')
        const res = await request.get(manifestHref!)
        expect(res.status()).toBe(200)
        const manifest = await res.json()
        expect(manifest.name).toBe('ROX.ONE')
        expect(manifest.display).toBe('standalone')
        expect(manifest.icons.length).toBeGreaterThanOrEqual(2)
    })

    test('OG image is generated and exposed', async ({ page, request }) => {
        const og = await page.locator('meta[property="og:image"]').getAttribute('content')
        expect(og).toContain('/og/default.png')
        const res = await request.get('/og/default.png')
        expect(res.status()).toBe(200)
        expect(res.headers()['content-type']).toContain('image/png')
    })

    test("user's platform is auto-highlighted via UA detection", async ({ page }) => {
        // The inline detect script runs synchronously during HTML parse and
        // applies `.dl-platform-active` to the button matching the user's OS.
        // By the time page.goto() resolves on `load`, the class is on the DOM.
        // We don't assert which platform — the runner's UA determines that;
        // contract is "exactly one button is highlighted on a known OS".
        const active = page.locator('a.dl-platform.dl-platform-active')
        await expect(active).toHaveCount(1)
    })

    test('info overlay opens on "i" and closes on Escape', async ({ page }) => {
        // Wait for hydration before exercising keyboard handlers — the SSR
        // HTML loads before React attaches the document-level keydown listener.
        await page.locator('html[data-rox-ready="true"]').waitFor({ state: 'attached' })
        await page.keyboard.press('i')
        const overlay = page.locator('[role="dialog"]')
        await expect(overlay).toBeVisible()
        await expect(overlay).toContainText('ROX.ONE Terminal')
        await page.keyboard.press('Escape')
        await expect(overlay).toBeHidden()
    })
})
