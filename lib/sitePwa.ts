/**
 * Phase 3 — installable PWA bits for *generated customer sites*
 * (not the gòke marketing app). Pure string helpers; no Node deps.
 */

export type SitePwaInput = {
  name: string;
  shortName?: string;
  description?: string;
  themeColor: string;
  backgroundColor: string;
  /** Absolute or relative logo for icons when available */
  logoUrl?: string;
  startUrl?: string;
};

function E(s: string) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Minimal brand mark SVG (letter tile) — works offline, no binary assets. */
export function siteIconSvg(name: string, bg: string, fg: string): string {
  const letter = (name.trim().charAt(0) || "G").toUpperCase();
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${E(name)}">
  <rect width="512" height="512" rx="96" fill="${E(bg)}"/>
  <text x="256" y="286" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="240" font-weight="700" fill="${E(fg)}">${E(letter)}</text>
</svg>
`;
}

export function siteManifestJson(input: SitePwaInput): string {
  const short =
    (input.shortName || input.name).slice(0, 12).trim() || "App";
  const icons: Array<Record<string, string>> = [
    {
      src: "icons/icon.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "any",
    },
    {
      src: "icons/icon.svg",
      sizes: "512x512",
      type: "image/svg+xml",
      purpose: "maskable",
    },
  ];
  if (input.logoUrl && /^https?:\/\//i.test(input.logoUrl)) {
    icons.unshift({
      src: input.logoUrl,
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    });
  }
  const manifest = {
    name: input.name.slice(0, 80),
    short_name: short,
    description: (input.description || input.name).slice(0, 160),
    start_url: input.startUrl || "./index.html",
    scope: "./",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: input.backgroundColor || "#0B0D12",
    theme_color: input.themeColor || "#0B0D12",
    lang: "en",
    icons,
  };
  return JSON.stringify(manifest, null, 2);
}

/** Offline-friendly SW for static multi-page sites on Cloudflare Pages. */
export function siteServiceWorkerJs(cacheName = "goke-site-v1"): string {
  return `/* gòke customer-site service worker */
const CACHE = ${JSON.stringify(cacheName)};
const PRECACHE = [
  "./",
  "./index.html",
  "./styles.css",
  "./script.js",
  "./manifest.webmanifest",
  "./icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        PRECACHE.map((u) => cache.add(u).catch(() => undefined))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
`;
}

/**
 * Client runtime: register SW + optional install banner.
 * Appended into generated script.js
 */
export function sitePwaRuntimeJs(): string {
  return `
/* gòke PWA runtime */
(function () {
  if (typeof window === "undefined") return;
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  var dismissedKey = "goke-pwa-dismiss";
  try {
    if (sessionStorage.getItem(dismissedKey) === "1") return;
  } catch (e) {}

  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    showBanner(false);
  });

  function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent || "");
  }
  function isStandalone() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator).standalone === true
    );
  }

  function showBanner(iosHint) {
    if (isStandalone()) return;
    if (document.getElementById("goke-pwa-banner")) return;
    var el = document.createElement("div");
    el.id = "goke-pwa-banner";
    el.setAttribute("role", "dialog");
    el.innerHTML =
      '<div class="goke-pwa-inner">' +
      "<strong>Install this app</strong>" +
      "<p>" +
      (iosHint
        ? "On iPhone: Share → Add to Home Screen"
        : "Add to your home screen for quick access") +
      "</p>" +
      '<div class="goke-pwa-actions">' +
      (iosHint
        ? ""
        : '<button type="button" class="goke-pwa-install">Install</button>') +
      '<button type="button" class="goke-pwa-dismiss">Not now</button>' +
      "</div></div>";
    document.body.appendChild(el);
    var installBtn = el.querySelector(".goke-pwa-install");
    if (installBtn) {
      installBtn.addEventListener("click", function () {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.finally(function () {
          deferred = null;
          el.remove();
        });
      });
    }
    el.querySelector(".goke-pwa-dismiss").addEventListener("click", function () {
      try {
        sessionStorage.setItem(dismissedKey, "1");
      } catch (e) {}
      el.remove();
    });
  }

  // iOS has no beforeinstallprompt — soft hint after a short delay
  if (isIos() && !isStandalone()) {
    setTimeout(function () {
      showBanner(true);
    }, 4000);
  }
})();
`;
}

/** CSS for install banner + ensure tabbar class works */
export function sitePwaCss(): string {
  return `
/* PWA install banner */
#goke-pwa-banner{
  position:fixed;left:12px;right:12px;bottom:calc(64px + env(safe-area-inset-bottom));
  z-index:120;pointer-events:none;
}
.goke-pwa-inner{
  pointer-events:auto;
  background:var(--ink-2, #12141c);
  color:var(--text, #f4f4f5);
  border:1px solid var(--line, rgba(255,255,255,.12));
  border-radius:14px;
  padding:12px 14px;
  box-shadow:0 12px 40px rgba(0,0,0,.35);
  max-width:420px;margin:0 auto;
}
.goke-pwa-inner strong{display:block;font-size:.95rem;margin-bottom:.2rem}
.goke-pwa-inner p{margin:0 0 .75rem;font-size:.8rem;color:var(--muted,#a1a1aa);line-height:1.4}
.goke-pwa-actions{display:flex;gap:.5rem;flex-wrap:wrap}
.goke-pwa-install,.goke-pwa-dismiss{
  border:0;border-radius:10px;padding:.55rem .9rem;font:inherit;font-size:.85rem;cursor:pointer;
}
.goke-pwa-install{background:var(--accent,#ff6a1f);color:var(--on-accent,#0b0d12);font-weight:600}
.goke-pwa-dismiss{background:transparent;color:var(--muted,#a1a1aa);border:1px solid var(--line,rgba(255,255,255,.12))}
@media(min-width:900px){#goke-pwa-banner{bottom:20px}}

/* Mobile bottom tabs — both class names for safety */
.tabbar,.mobile-tabbar{
  display:flex;position:fixed;bottom:0;left:0;right:0;z-index:90;
  background:rgba(7,9,15,.94);
  backdrop-filter:blur(12px);border-top:1px solid var(--line,rgba(255,255,255,.1));
  padding:.35rem .5rem calc(.35rem + env(safe-area-inset-bottom));
  justify-content:space-around;gap:.25rem;
}
.tabbar a,.mobile-tabbar a{
  flex:1;font-size:.65rem;color:var(--muted,#a1a1aa);text-align:center;
  padding:.45rem .2rem;text-decoration:none;border-radius:10px;
}
.tabbar a[aria-current="page"],.mobile-tabbar a[aria-current="page"]{color:var(--accent,#ff6a1f)}
@media(min-width:900px){.tabbar,.mobile-tabbar{display:none}}
body{padding-bottom:calc(4.5rem + env(safe-area-inset-bottom))}
@media(min-width:900px){body{padding-bottom:0}}
`;
}

/** Extra <head> tags for installability */
export function sitePwaHeadTags(input: SitePwaInput): string {
  const theme = E(input.themeColor || "#0B0D12");
  return `<link rel="manifest" href="manifest.webmanifest"/>
<meta name="theme-color" content="${theme}"/>
<meta name="mobile-web-app-capable" content="yes"/>
<meta name="apple-mobile-web-app-capable" content="yes"/>
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/>
<meta name="apple-mobile-web-app-title" content="${E((input.shortName || input.name).slice(0, 12))}"/>
<link rel="apple-touch-icon" href="icons/icon.svg"/>
<link rel="icon" href="icons/icon.svg" type="image/svg+xml"/>`;
}

/** Bundle all static PWA files for a site ZIP */
export function buildSitePwaFiles(input: SitePwaInput): Record<string, string> {
  const bg = input.backgroundColor || "#0B0D12";
  const fg = input.themeColor || "#FF6A1F";
  return {
    "manifest.webmanifest": siteManifestJson(input),
    "sw.js": siteServiceWorkerJs(
      "goke-" + (input.shortName || input.name).toLowerCase().replace(/\W+/g, "").slice(0, 12) + "-v1"
    ),
    "icons/icon.svg": siteIconSvg(input.name, bg, fg === bg ? "#ffffff" : fg),
  };
}
