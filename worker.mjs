// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Keep only public content-addressed styles at the edge. Never substitute a
// different version for a replay, or cache the HTML of a missing asset.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// ---- The site's own backend ----------------------------------------------
// The contact form (backend contract: POST /api/_site/contact) and the
// measurement kit's event sink. A visitor who opens one of these addresses
// in a browser gets a redirect to the contact page — a page, never raw JSON.

const contactRate = new Map(); // per-isolate: ip -> timestamps inside the window
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function contactRateLimited(ip, now = Date.now()) {
  const hits = (contactRate.get(ip) ?? []).filter((at) => now - at < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    contactRate.set(ip, hits);
    return true;
  }
  hits.push(now);
  contactRate.set(ip, hits);
  if (contactRate.size > 5000) {
    for (const [key, stamps] of contactRate) {
      if (stamps.every((at) => now - at >= RATE_WINDOW_MS)) contactRate.delete(key);
    }
  }
  return false;
}

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// ---- The measurement kit's event sink (owner-accounts.md, Events) --------
// The kit POSTs one {name, path, props, sid} per event to /api/_site/events;
// this sink is the record the owner's funnel is read from. Everything in a
// request is a browser claim, so the sink is strict: writers from the
// deployment's own origins only (exact hosts, wildcards never), props as a
// few short validated values (no raw URLs, query strings or visitor
// identifiers; unvalidated utm_* refused), server-only event names refused,
// oversized payloads rejected, probes always marked, DNT/GPC honored, and
// the first-party build marker stamped here from trusted deployment
// metadata — never from the page, never inferred from time, branch or
// request. A refused request is a 4xx and stores nothing; a missing marker
// is omitted, never fabricated.

const SERVER_ONLY_EVENT_NAMES = new Set([
  // Only the Worker's own code writes these (a checkout route once it has
  // created the provider checkout, the payment webhook after it verified the
  // provider's signature), straight into shipsite_events with an evs_ id and
  // 16 lowercase hex characters. A payment the page reports is no payment:
  // refuse the name with a 400 and store nothing. History is never retagged.
  "checkout_started", "checkout_completed", "checkout_error", "checkout_expired",
  "payment_failed", "purchase", "refund", "paid_task",
]);

const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const VISIT_ID_RE = /^[0-9a-f]{16}$/;
const COMMIT_SHA_RE = /^[0-9a-f]{40}$/;
// The kit's build-marker form (lib/shipsite-events.ts) and the sane shape of
// a deployment version id. A client value outside these forms is dropped.
const BUILD_VERSION_RE = /^ver_[A-Za-z0-9_.-]{1,124}$/;
const DEPLOY_VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{4,127}$/;
// Campaign labels: short plain tags, and utm_content is placement-only (a
// Shipsite placement code), never free text. Any other key in the utm_*
// namespace is an unvalidated utm parameter and is refused.
const UTM_LABEL_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const UTM_CONTENT_RE = /^bl_[0-9a-f]{8}-[0-9a-f]{3}$/;
const UTM_KEYS = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content"]);
// Props are a few short codes and numbers: never a raw URL, a query string,
// an email or a control character.
const PROP_KEY_RE = /^[a-z][a-z0-9_.]{0,39}$/;
const PROP_URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const PROP_CONTROL_RE = /[\u0000-\u001f\u007f]/;
const MAX_BODY_BYTES = 8192;
const MAX_PROPS = 24;
const MAX_PROP_CHARS = 120;
const probeMarked = (value) =>
  value === 1 || value === true || (typeof value === "string" && /^(1|true)$/i.test(value.trim()));

const eventRate = new Map(); // per-isolate: visitor -> timestamps inside the window
const EVENT_RATE_WINDOW_MS = 10 * 60 * 1000;
const EVENT_RATE_MAX = 600;

function eventRateLimited(visitor, now = Date.now()) {
  const hits = (eventRate.get(visitor) ?? []).filter((at) => now - at < EVENT_RATE_WINDOW_MS);
  hits.push(now);
  eventRate.set(visitor, hits);
  if (eventRate.size > 5000) {
    for (const [key, stamps] of eventRate) {
      if (stamps.every((at) => now - at >= EVENT_RATE_WINDOW_MS)) eventRate.delete(key);
    }
  }
  return hits.length > EVENT_RATE_MAX;
}

// Exact-host equality only, against the serving host and the configured
// origin (NEXT_PUBLIC_SITE_URL of the deploying environment). A wildcard or
// suffix match (*.example.com, any *.workers.dev) is never accepted: an
// Origin no deployment of this site serves cannot write here. A request with
// no Origin header (QA's script replay, curl) makes no cross-origin claim
// and is allowed; a present one must be same-origin, the configured origin,
// or local replay over http on a loopback host (wrangler dev).
function originAllowed(request, url, env) {
  const header = request.headers.get("Origin");
  if (!header) return true;
  let origin;
  try { origin = new URL(header); } catch { return false; }
  const host = origin.host.toLowerCase();
  if (!host || host.includes("*")) return false;
  if (origin.protocol === "http:" && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) return true;
  if (origin.protocol !== "https:") return false;
  if (host === url.host.toLowerCase()) return true;
  try {
    const site = new URL(env.NEXT_PUBLIC_SITE_URL);
    return site.protocol === "https:" && host === site.host.toLowerCase();
  } catch { return false; }
}

// The first-party marker, stamped server-side only. A validated
// site_version_id the kit carried from its own deployed build survives;
// otherwise the deployed Worker version (CF_VERSION_METADATA) is used;
// otherwise the deployment's immutable 40-hex lowercase commit
// (env.SHIPSITE_EVENT_VERSION); otherwise nothing. Never inferred from time,
// branch or request, and never taken from the body outside the kit's
// validated build form.
function firstPartyMarker(env, claimedVersion) {
  if (claimedVersion) return ["site_version_id", claimedVersion];
  const versionId = env?.CF_VERSION_METADATA?.id;
  if (typeof versionId === "string" && DEPLOY_VERSION_RE.test(versionId)) return ["site_version_id", versionId];
  const commit = typeof env?.SHIPSITE_EVENT_VERSION === "string" ? env.SHIPSITE_EVENT_VERSION.trim() : "";
  if (COMMIT_SHA_RE.test(commit)) return ["site_commit_sha", commit];
  return null; // no trusted build metadata: no marker, not a fabricated one
}

function validPropValue(value) {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  return value.length <= MAX_PROP_CHARS && !PROP_URL_RE.test(value) && !PROP_CONTROL_RE.test(value) && !/[@?]/.test(value);
}

async function handleSiteEvent(request, env, url) {
  if (request.method === "GET") return Response.redirect(new URL("/contact/", url.origin).href, 302);
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  if (!originAllowed(request, url, env)) return jsonResponse({ error: "origin_rejected" }, 403);
  // DNT and Global Privacy Control are honored at the sink too: the kit
  // already withholds these browsers, so one that still arrives is accepted
  // but never counted.
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1") {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  if (!env.DB) return jsonResponse({ error: "storage_unavailable" }, 503);
  // Rate-limit per visitor (QA's x-shipsite-qa-visit header when present,
  // else the connecting IP) so a runaway client cannot flood the record.
  const visitor = request.headers.get("x-shipsite-qa-visit")?.slice(0, 64) || request.headers.get("CF-Connecting-IP") || "unknown";
  if (eventRateLimited(visitor)) return jsonResponse({ error: "rate_limited" }, 429);
  const declaredLength = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) return jsonResponse({ error: "payload_too_large" }, 413);
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name : "";
  if (!EVENT_NAME_RE.test(name)) return jsonResponse({ error: "invalid_event" }, 400);
  // run_qa_checks posts checkout_completed here and expects this 400: a
  // payment the page reported is no payment, so the name is refused and
  // nothing is stored.
  if (SERVER_ONLY_EVENT_NAMES.has(name)) return jsonResponse({ error: "server_only_event" }, 400);
  // path is the page address only: a relative path without query, hash,
  // scheme or control characters. A raw URL is refused, never persisted.
  const rawPath = typeof body?.path === "string" ? body.path : "";
  if (rawPath && (rawPath.length > 300 || !rawPath.startsWith("/") || /[\s?#\\]/.test(rawPath) || PROP_CONTROL_RE.test(rawPath))) {
    return jsonResponse({ error: "invalid_path" }, 400);
  }
  // The visit id: only the kit's 16-hex session-mode id (consent). Aggregate
  // mode sends none, and any other identifier-shaped value is refused.
  if (body?.sid !== undefined && (typeof body.sid !== "string" || (body.sid !== "" && !VISIT_ID_RE.test(body.sid)))) {
    return jsonResponse({ error: "invalid_visit_id" }, 400);
  }
  const sid = typeof body?.sid === "string" && VISIT_ID_RE.test(body.sid) ? body.sid : null;
  const claimed = body?.props;
  if (claimed !== undefined && (typeof claimed !== "object" || claimed === null || Array.isArray(claimed))) {
    return jsonResponse({ error: "invalid_props" }, 400);
  }
  const entries = Object.entries(claimed ?? {});
  if (entries.length > 48) return jsonResponse({ error: "invalid_props" }, 400); // bound before validating
  // One pass over the page's claims. Markers and identifiers never pass
  // through: the commit is server-only, the visit id lives in sid, and a
  // version survives only in the kit's validated build form. Without a
  // session visit id (aggregate mode) the event keeps no attempt id and no
  // checkout reference at all.
  let claimedVersion = "";
  let probe = request.headers.get("x-shipsite-probe") != null || request.headers.get("x-shipsite-qa-visit") != null;
  const kept = [];
  for (const [rawKey, value] of entries) {
    const key = typeof rawKey === "string" ? rawKey : "";
    if (key === "__proto__" || key === "constructor" || key === "prototype") return jsonResponse({ error: "invalid_props" }, 400);
    if (key === "site_commit_sha" || key === "sfr" || key === "shipsite_ref" || key === "shipsite_sid") continue;
    if (key === "site_version_id") {
      if (typeof value === "string" && BUILD_VERSION_RE.test(value)) claimedVersion = value;
      continue;
    }
    if (key === "probe") {
      if (probeMarked(value)) probe = true;
      continue;
    }
    if (key === "attempt_id" || key === "ref") {
      if (!sid) continue; // aggregate mode: no identifiers
      if (typeof value !== "string" || !VISIT_ID_RE.test(value)) return jsonResponse({ error: "invalid_props" }, 400);
      kept.push([key, value]);
      continue;
    }
    if (!PROP_KEY_RE.test(key)) return jsonResponse({ error: "invalid_props" }, 400);
    if (key.startsWith("utm_")) {
      // Only validated campaign labels and the placement code are accepted;
      // unvalidated utm parameters are refused, not sanitized.
      if (!UTM_KEYS.has(key)) return jsonResponse({ error: "invalid_props" }, 400);
      const label = typeof value === "string" ? value : "";
      if (!(key === "utm_content" ? UTM_CONTENT_RE : UTM_LABEL_RE).test(label)) return jsonResponse({ error: "invalid_props" }, 400);
      kept.push([key, label.toLowerCase()]);
      continue;
    }
    if (!validPropValue(value)) return jsonResponse({ error: "invalid_props" }, 400);
    kept.push([key, value]);
  }
  if (kept.length > MAX_PROPS) return jsonResponse({ error: "invalid_props" }, 400);
  // Stamp the first-party marker and the probe flag ahead of the tool's own
  // details (a downstream reader may take the first properties first), then
  // the validated props in the order the kit sent them.
  const marker = firstPartyMarker(env, claimedVersion);
  const stamped = {};
  if (marker) stamped[marker[0]] = marker[1];
  if (probe) stamped.probe = true;
  for (const [key, value] of kept) {
    if (!Object.prototype.hasOwnProperty.call(stamped, key)) stamped[key] = value;
  }
  const props = Object.keys(stamped).length ? JSON.stringify(stamped) : null;
  const id = "evt_" + Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  try {
    await env.DB
      .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, name, rawPath || null, props, new Date().toISOString(), sid)
      .run();
  } catch (error) {
    console.warn(`event-store-failed: ${error?.message ?? error}`);
    return jsonResponse({ error: "storage_unavailable" }, 503);
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

async function handleSiteApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/_site/contact") {
    if (request.method === "GET") return Response.redirect(new URL("/contact/", url.origin).href, 302);
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
    if (!env.DB) return jsonResponse({ error: "storage_unavailable" }, 503);
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    if (contactRateLimited(ip)) return jsonResponse({ error: "rate_limited" }, 429);
    const body = await readJson(request);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim().slice(0, 200) : "";
    if (!EMAIL_RE.test(email) || email.length > 320 || !message || message.length > 10_000) {
      return jsonResponse({ error: "invalid_input" }, 400);
    }
    try {
      await env.DB
        .prepare("INSERT INTO shipsite_contact_messages (name, email, message) VALUES (?, ?, ?)")
        .bind(name || null, email, message)
        .run();
    } catch (error) {
      console.warn(`contact-store-failed: ${error?.message ?? error}`);
      return jsonResponse({ error: "storage_unavailable" }, 503);
    }
    return jsonResponse({ ok: true }, 200);
  }
  if (path === "/api/_site/events") return handleSiteEvent(request, env, url);
  return null; // any other /api path falls through to the asset layer's 404 page
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600", ...(env.SHIPSITE_ENVIRONMENT !== "production" ? { "X-Robots-Tag": "noindex, nofollow" } : {}) } });
    const canonical = publicHostRedirect(request, env);
    if (canonical) return Response.redirect(canonical, 308);
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname.startsWith("/api/")) {
      const apiResponse = await handleSiteApi(request, env, requestUrl);
      if (apiResponse) {
        const apiHeaders = new Headers(apiResponse.headers);
        apiHeaders.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
        apiHeaders.set("X-Content-Type-Options", "nosniff");
        apiHeaders.set("Referrer-Policy", referrerPolicyFor(request.url));
        if (env.SHIPSITE_ENVIRONMENT !== "production") apiHeaders.set("X-Robots-Tag", "noindex, nofollow");
        return new Response(apiResponse.body, {
          status: apiResponse.status,
          statusText: apiResponse.statusText,
          headers: apiHeaders,
        });
      }
    }
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    // A preview (any non-production deployment) is never indexed; the header
    // rides on pages and API answers alike, matching the build's robots meta.
    if (preview) headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
