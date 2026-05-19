# Self-hosted analytics for rox.one — 3 architecture options

> Decide-then-do doc. User wants visit counts + browser fingerprint
> tracking, **NOT** through GA / Uptime.com / any third party. The data
> sink and the dashboard must live on infrastructure we own. Three real
> options below, ordered cheapest → most powerful.

---

## Requirements (from session 2026-05-19)

1. **Self-hosted** — no GA, no Uptime.com, no Mixpanel, no Plausible.io,
   no Fathom. We own the data. (Self-hosted Plausible / Umami counts.)
2. **Visit counts** — pageviews, uniques, per-locale split (ru/en/zh),
   per-referrer, per-platform (mac/linux/windows).
3. **Browser fingerprint** — coarse fingerprint per visitor so we can
   estimate unique users without cookies. Hash of `userAgent + accept-
   language + screen + tz + canvas/audio short hash`. NOT a precise
   reidentification primitive — that's a privacy trap.
4. **Self-served API** — the data lives at api.rox.one/analytics or a
   dedicated route on the same Cloudflare account as the worker.
5. **No PII** — never store IP directly; truncate to /24 (IPv4) or /48
   (IPv6) at the edge. Never store full URLs with query strings (drop
   `?token=…` / `?utm_…`). Never store the raw fingerprint — only the
   SHA-256 of `fingerprint+daily-salt`, so day-N data can't link to
   day-N+1 data on the same browser.
6. **GDPR-defensible** — log a banner ONLY if the truncated-IP + daily
   salt approach isn't sufficient for the EU jurisdiction we serve
   (consult legal). Otherwise no banner needed.

---

## Option A — Cloudflare Worker + D1 (cheapest, fits today's stack)

**Stack:** new Worker `rox-one-analytics` on the existing CF account
+ D1 (CF's serverless SQLite). Frontend pings `https://api.rox.one/v1/p`
with a tiny JSON body on `pageshow`.

```
rox.one splash  ──fetch──>  api.rox.one/v1/p   (rox-one-analytics worker)
                                  │
                                  ├──> D1: pageviews table (append-only)
                                  └──> KV: daily salt rotation
```

**Schema (D1):**
```sql
CREATE TABLE pageviews (
  id          TEXT PRIMARY KEY,         -- ULID generated at edge
  ts          INTEGER NOT NULL,         -- unix epoch ms
  path        TEXT NOT NULL,            -- /, /en/, /zh/, /changelog
  locale      TEXT,                     -- ru | en | zh | other
  referrer    TEXT,                     -- truncated to host
  platform    TEXT,                     -- mac | linux | windows | other
  country     TEXT,                     -- CF country header
  ip_class    TEXT,                     -- /24 of v4 or /48 of v6
  fp_hash     TEXT NOT NULL,            -- SHA256(fingerprint + daily-salt)
  is_unique_d INTEGER NOT NULL DEFAULT 0  -- 1 if first fp_hash today
);
CREATE INDEX idx_pageviews_ts ON pageviews (ts);
CREATE INDEX idx_pageviews_fp_day ON pageviews (fp_hash, ts);
```

**Pros:**
- Zero new infra. Same CF account, same wrangler workflow.
- D1 free tier: 5GB storage + 25B rows-read/day + 50M rows-written/month.
  Enough for >1M pageviews/month at our traffic scale (probably 10×).
- < 50 LOC of worker code (event ingest + simple SQL).
- Latency: same edge as the worker that serves binaries; ~5-20ms p50.

**Cons:**
- Dashboard is DIY — D1 has no built-in UI. Either build a tiny Astro
  `/admin/analytics` page (with basic auth) or use `wrangler d1 execute`
  + the CF dashboard's SQL console.
- D1 has eventual consistency across regions during heavy writes; fine
  for analytics (lossy is acceptable).

**Cost:** $0 (free tier) → ~$5/month at 10M pageviews.

**Effort:** ~4 hours to ship worker + frontend ping + minimal dashboard.

---

## Option B — Hono + Postgres (Neon free tier), full-control SQL

**Stack:** Hono API on a dedicated host (Fly.io / Railway / a small EC2)
+ Neon serverless Postgres. Same frontend ping shape; backend is a
real Postgres so the dashboard can be Grafana / Metabase / a Next.js
admin page hitting raw SQL.

```
rox.one splash ──fetch──>  api.rox.one/v1/p  (Hono on Fly.io)
                                  │
                                  └──> Neon Postgres (analytics schema)
                                         │
                              Grafana / Metabase / custom dashboard
```

**Schema:** as in Option A, plus:
- Materialized view `daily_visitors` (refresh hourly).
- TimescaleDB hypertable for `pageviews` if we want >6mo retention with
  fast time-bucket queries.

**Pros:**
- Real Postgres = real BI tooling. Grafana boards out of the box.
- Easy to extend: add `funnels`, `events` (clicks on download buttons,
  language switcher use), `sessions` (server-side session join via
  fp_hash).
- Neon free tier: 0.5GB + 191 compute-hours/month. Enough for our
  traffic for ~6mo before needing $19/mo paid plan.

**Cons:**
- One more service to maintain (Hono worker on Fly.io). Adds ops cost,
  cold-start latency (100-300ms first hit).
- Higher latency than Option A (Hono on Fly LHR ≈ 70ms vs CF edge 15ms).
- Dashboard isn't free — Grafana is, but you need to host it too, or
  pay Grafana Cloud free tier (10k metrics, fine for us).

**Cost:** $0 free tier → $19 Neon paid + $5 Fly small machine =
$24/month at growth scale.

**Effort:** ~1-2 days to ship Hono service + frontend + Grafana board.

---

## Option C — Umami self-hosted (Postgres-backed, ready-made dashboard)

**Stack:** [Umami](https://umami.is/) is open-source, MIT-licensed,
runs as a Next.js app + Postgres. We self-host on Fly.io / a small VM.
Frontend pings their JS snippet (one-line in `<head>`).

```
rox.one splash ──umami-script──>  analytics.rox.one  (Umami container)
                                          │
                                          └──> Postgres on Neon
```

**Pros:**
- **Dashboard is free, built, and tested.** Pageviews / referrers /
  countries / devices / browsers visualized out of the box.
- 1-line frontend integration; Umami's collector does fingerprinting +
  fragmenting itself (uses Salted-Daily-Hash, the exact pattern we want).
- Active OSS project (12k+ stars). No vendor lock — it's our database.
- GDPR-friendly by design (no cookies, no PII).

**Cons:**
- Less flexibility on the schema. If we want non-standard events (e.g.
  "user opened the command palette and ran a binary download from
  there"), Umami's custom-events API is OK but limited compared to
  hand-rolled.
- Adds a Next.js app to our infra — yet another deploy unit.
- The fingerprinting Umami does is hash-based pageviewers; coarser than
  Option A/B's hand-rolled hash if we want to track canvas+audio.

**Cost:** $5-15/month (Fly machine + Neon).

**Effort:** ~3 hours (deploy umami docker, point analytics.rox.one DNS,
add `<script>` to splash).

---

## Recommendation

**Start with Option A (CF Worker + D1)**, ship the frontend ping in
this same site-polish PR, get production data flowing immediately at
$0 cost. The data lives in our CF account from day one.

If at month-3 we want a real dashboard with funnels and cohort
analysis (without building it), migrate to **Option C (Umami)** by
exporting the D1 table → Postgres and pointing the frontend at the
Umami collector instead. Both schemas are pageview-shaped, so the
migration is `COPY` + `INSERT` not a re-instrumentation.

**Skip Option B** unless we end up doing custom event taxonomies that
Umami can't handle — overkill for our scale today.

---

## Open questions for the user

1. **Daily-salt rotation:** are we OK with the daily salt being stored
   in CF KV (auto-rotated by a Cron Trigger at 00:00 UTC)? Or do you
   want it derived from `Date.now() / DAY_MS` so it's stateless?
2. **Retention:** how long do we keep per-visit rows? 90 days? 1 year?
3. **Admin dashboard auth:** if Option A, do we want Cloudflare Access
   in front of `/admin/analytics`, or plain HTTP basic-auth?
4. **Event taxonomy beyond pageviews:** do we care about button-click
   events (which platform was downloaded), or just visits?
5. **Cookie banner:** do we anticipate EU operations under GDPR that
   require a banner anyway? If yes, Option A's "no cookies, hashed
   fingerprint, truncated IP" stance is the strongest GDPR position;
   no banner needed.

When you answer 1-3 I can ship Option A end-to-end in a follow-up PR.

---

## File outputs for whichever option lands

- `infra/cloudflare/rox-one-analytics.worker.ts` — ingest endpoint
- `infra/cloudflare/wrangler.rox-one-analytics.toml` — wrangler config
- `src/scripts/analytics.ts` — frontend ping (fires on `pageshow`,
  not `load` — survives bfcache restores)
- `src/components/Splash.astro` — add the `<script>` import
- `.github/workflows/deploy-analytics.yml` — wrangler deploy on push
- `migrations/0001_pageviews.sql` — D1 schema (Option A)
