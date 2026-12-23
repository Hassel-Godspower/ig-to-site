import { resolveOpulentDirection } from "./opulentDirection";
import { normalizeSitePlan, defaultPlanForNiche, type SitePlan } from "./sitePlan";
import { resolveTemplateFamily, type FamilyPage, type TemplateFamily } from "./templateFamilies";
import {
  resolveDesignDna,
  dnaToShellTheme,
  spacingPad,
  type DesignDna,
} from "./designDna";
import { assembleHomeMain, assembleServicesBody, assembleListingBody } from "./siteBlocks";
import { assembleCartPageBody, buildBookingCatalogJson, BOOKING_CART_CSS } from "./bookingPages";
import {
  assembleCommerceCartBody,
  assembleCommerceCheckoutBody,
  productsScriptTag,
  AURELIA_CART_CSS,
} from "./commercePages";
import type { CatalogItem, CatalogSeed } from "./extractCatalog";
import { COMMERCE_BOOKING_RUNTIME, ensureCommerceRuntime } from "./staticCommerceRuntime";
import { catalogFromTitles, isShoppableFamily, modeForFamily } from "./extractCatalog";
import {
  buildSitePwaFiles,
  sitePwaCss,
  sitePwaHeadTags,
  sitePwaRuntimeJs,
} from "./sitePwa";
/**
 * Deterministic premium shell (craft: ifitnessng.pages.dev).
 */
export type ShellTheme = {
  ink: string; ink2: string; surface: string; line: string;
  text: string; muted: string; accent: string; accentDim: string;
  accentGlow: string; onAccent: string; mode: "dark" | "light";
  fontDisplay: string;
  fontBody: string;
  googleFontsHref: string;
  radius: string;
  radiusLg: string;
};
export type ShellService = { tag: string; title: string; body: string; image: string };
export type ShellLayout = "opulent" | "performance" | "authority";

export type ShellContent = {
  brand: string; logoUrl: string; kicker: string;
  headlineLine1: string; headlineLine2: string; lead: string;
  primaryCta: string; secondaryCta: string;
  metrics: { value: string; label: string }[];
  marquee: string[]; services: ShellService[];
  aboutTitle: string; aboutParagraphs: string[]; aboutList: string[]; aboutImage: string;
  gallery: { src: string; alt: string }[];
  quotes: { text: string; author: string }[];
  ctaTitle: string; ctaBody: string; footerBlurb: string;
  nav: { href: string; label: string }[];
  waNumber: string; theme: ShellTheme;
  /** @deprecated use plan — kept for compat */
  layout?: ShellLayout;
  /** AI + niche composition plan */
  plan: SitePlan;
  /** Structured sellable / bookable items */
  products: CatalogItem[];
  shoppable: boolean;
  cartMode: "commerce" | "booking" | "brochure";
  cartAddLabel: string;
  cartCheckoutLabel: string;
};
const E = (s: string) =>
  String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

export function themeForNiche(
  nicheId: string,
  brandPrimary?: string
): ShellTheme {
  const dnaTheme = dnaToShellTheme(
    resolveDesignDna(nicheId || "general_business"),
    brandPrimary
  );

  // dnaToShellTheme may include heroVariant / motion — ShellTheme only needs shell tokens
  return {
    ink: dnaTheme.ink,
    ink2: dnaTheme.ink2,
    surface: dnaTheme.surface,
    line: dnaTheme.line,
    text: dnaTheme.text,
    muted: dnaTheme.muted,
    accent: dnaTheme.accent,
    accentDim: dnaTheme.accentDim,
    accentGlow: dnaTheme.accentGlow,
    onAccent: dnaTheme.onAccent,
    mode: dnaTheme.mode,
    fontDisplay: dnaTheme.fontDisplay,
    fontBody: dnaTheme.fontBody,
    googleFontsHref: dnaTheme.googleFontsHref,
    radius: dnaTheme.radius,
    radiusLg: dnaTheme.radiusLg,
  };
}


export function layoutForNiche(nicheId: string): ShellLayout {
  const o = resolveOpulentDirection(nicheId || "general_business");
  const a = o.archetype;
  if (
    a === "athletic_edge" ||
    a === "technical_opulence" ||
    a === "product_clarity" ||
    a === "editorial_craft"
  ) {
    return "performance";
  }
  if (a === "quiet_authority" || a === "clinical_precision") {
    return "authority";
  }
  // exotic_sanctuary, sensorial_indulgence, modern_heritage, warm_institution
  return "opulent";
}

export function shellCss(theme: ShellTheme, dna?: DesignDna): string {
  const t = theme;
  const d = t.mode === "dark";
  const pad = spacingPad(dna?.spacingScale || "studio");
  const motion = dna?.motion || "soft";
  const revealDur =
    motion === "crisp" ? "0.35s" : motion === "cinematic" ? "0.9s" : "0.55s";

  return `/* goke shell — DNA-aware */
:root{
  --ink:${t.ink};
  --ink-2:${t.ink2};
  --surface:${t.surface};
  --line:${t.line};
  --text:${t.text};
  --muted:${t.muted};
  --accent:${t.accent};
  --accent-dim:${t.accentDim};
  --accent-glow:${t.accentGlow};
  --on-accent:${t.onAccent};
  --radius:${t.radius};
  --radius-lg:${t.radiusLg};
  --max:1180px;
  --font-display:${t.fontDisplay};
  --font-body:${t.fontBody};
  --section-pad:${pad.section};
  --section-y:${pad.sectionY};
  --reveal-dur:${revealDur};
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{
  font-family:var(--font-body);
  background:var(--ink);
  color:var(--text);
  line-height:1.65;
  min-height:100vh;
  -webkit-font-smoothing:antialiased;
}
img{max-width:100%;display:block;height:auto}
a{color:inherit;text-decoration:none}
ul{list-style:none}
h1,h2,h3{
  font-family:var(--font-display);
  font-weight:600;
  line-height:1.12;
  letter-spacing:-.02em;
}
.site-header{
  position:fixed;top:0;left:0;right:0;z-index:100;
  border-bottom:1px solid transparent;
  transition:background .3s,border-color .3s,backdrop-filter .3s;
}
.site-header.is-scrolled{
  background:${d
    ? "color-mix(in srgb, var(--ink) 88%, transparent)"
    : "color-mix(in srgb, var(--ink) 92%, transparent)"};
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  border-bottom-color:var(--line);
}
.nav-bar{
  max-width:var(--max);margin:0 auto;padding:1rem 1.35rem;
  display:flex;align-items:center;justify-content:space-between;gap:1rem;
}
.brand{
  display:inline-flex;align-items:center;gap:.55rem;
  font-family:var(--font-display);font-weight:700;font-size:1.25rem;letter-spacing:-.02em;
}
.brand img{height:36px;width:auto;max-width:120px;object-fit:contain;border-radius:8px}
.desktop-nav{display:none;gap:1.75rem;align-items:center}
.desktop-nav a{font-size:.88rem;color:var(--muted);font-weight:500;transition:color .2s}
.desktop-nav a:hover,.desktop-nav a[aria-current="page"]{color:var(--text)}
.header-ctas{display:none}
.nav-toggle{
  width:44px;height:44px;border:1px solid var(--line);border-radius:12px;
  background:transparent;display:grid;place-items:center;gap:5px;cursor:pointer;
}
.nav-toggle span{display:block;width:18px;height:2px;background:var(--text);border-radius:2px}
.mobile-nav{
  display:none;flex-direction:column;gap:1rem;padding:1rem 1.35rem 1.5rem;
  background:var(--ink-2);border-bottom:1px solid var(--line);
}
.mobile-nav:not([hidden]){display:flex}
.mobile-nav a{font-size:1rem;color:var(--muted)}
.mobile-nav a.cta{
  color:var(--on-accent);background:var(--accent);
  padding:.85rem 1.2rem;border-radius:999px;text-align:center;font-weight:600;
}
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:.4rem;
  padding:.9rem 1.5rem;border-radius:999px;font-weight:600;font-size:.82rem;
  letter-spacing:.04em;border:1px solid transparent;cursor:pointer;
  transition:transform .2s,background .2s,border-color .2s,color .2s;
}
.btn-primary{background:var(--accent);color:var(--on-accent)}
.btn-primary:hover{filter:brightness(1.06);transform:translateY(-1px)}
.btn-ghost{background:transparent;color:var(--text);border-color:var(--line)}
.btn-ghost:hover{border-color:var(--accent);color:var(--accent)}
.btn-sm{padding:.55rem 1rem;font-size:.78rem}
.btn-outline{background:transparent;border-color:var(--accent);color:var(--accent)}
.btn-outline:hover{background:var(--accent);color:var(--on-accent)}
.tech-orb,.tech-glow,.collage-word{pointer-events:none!important}

/* Performance hero (asymmetric) */
.hero{display:grid;gap:0;min-height:88vh;padding-top:72px}
.hero-visual{position:relative;min-height:42vh;background:var(--ink-2)}
.hero-visual img{width:100%;height:100%;object-fit:cover;min-height:42vh}
.hero-visual::after{
  content:"";position:absolute;inset:0;
  background:linear-gradient(to top,var(--ink) 0%,transparent 55%);
}
.hero-body{padding:2rem 1.35rem 3rem;max-width:var(--max);margin:0 auto;width:100%}
.hero-kicker{
  font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;
  color:var(--accent);margin-bottom:1rem;
}
.hero h1{font-size:clamp(2.4rem,7vw,4.2rem);margin-bottom:1rem}
.hero h1 .line2{color:var(--accent)}
.hero-lead{color:var(--muted);font-size:1.05rem;max-width:36ch;margin-bottom:1.75rem;line-height:1.7}
.hero-actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-bottom:2rem}
.hero-metrics{
  display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;
  padding-top:1.5rem;border-top:1px solid var(--line);
}
.hero-metrics strong{display:block;font-family:var(--font-display);font-size:1.75rem}
.hero-metrics span{font-size:.72rem;color:var(--muted);text-transform:uppercase;font-weight:600}

/* Opulent full-bleed */
.hero-bleed{position:relative;min-height:100vh;display:flex;align-items:flex-end;padding:0;overflow:hidden}
.hero-bleed .hero-media{position:absolute;inset:0;z-index:0}
.hero-bleed .hero-media img{width:100%;height:100%;object-fit:cover}
.hero-bleed .hero-overlay{
  position:absolute;inset:0;z-index:1;
  background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,.55) 40%,var(--ink) 100%);
}
.hero-bleed .hero-content{
  position:relative;z-index:2;max-width:var(--max);margin:0 auto;
  padding:7rem 1.35rem 4rem;width:100%;
}
.hero-bleed .eyebrow{
  font-size:.75rem;letter-spacing:.18em;text-transform:uppercase;
  color:var(--accent);margin-bottom:1.25rem;font-weight:500;
}
.hero-bleed h1{
  font-size:clamp(2.6rem,6.5vw,4.5rem);font-weight:400;max-width:14ch;
  margin-bottom:1.25rem;line-height:1.08;
}
.hero-bleed .hero-lead{max-width:38ch;font-size:1.08rem;color:var(--text);opacity:.88;margin-bottom:2rem}
.hero-bleed .hero-actions{margin-bottom:0}

/* Authority */
.hero-authority{padding:8rem 1.35rem 4rem;max-width:var(--max);margin:0 auto}
.hero-authority .eyebrow{
  font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;
  color:var(--accent);margin-bottom:1.25rem;
}
.hero-authority h1{font-size:clamp(2.5rem,5.5vw,3.8rem);max-width:16ch;margin-bottom:1.25rem}
.hero-authority .hero-lead{max-width:42ch;color:var(--muted);margin-bottom:2rem}
.hero-authority-grid{display:grid;gap:2rem;align-items:center}
@media(min-width:900px){
  .hero-authority-grid{grid-template-columns:1.1fr .9fr}
  .hero{grid-template-columns:1fr 1fr;align-items:stretch;min-height:100vh;padding-top:0}
  .hero-visual{min-height:100vh}
  .hero-visual img{min-height:100vh}
  .hero-body{display:flex;flex-direction:column;justify-content:center;padding:6rem 2rem}
}

.section{padding:var(--section-y) 1.35rem}
.section-inner{max-width:var(--max);margin:0 auto}
.section-label{
  font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;
  color:var(--accent);margin-bottom:.75rem;
}
.section-title{font-size:clamp(1.75rem,3.5vw,2.6rem);margin-bottom:1rem}
.section-copy{color:var(--muted);max-width:42ch;margin-bottom:2rem;line-height:1.7}

.bento{display:grid;gap:1rem}
.bento-card{
  position:relative;border-radius:var(--radius-lg);overflow:hidden;
  border:1px solid var(--line);background:var(--surface);min-height:280px;
  display:flex;flex-direction:column;justify-content:flex-end;
}
.bento-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.45}
.bento-card .body{
  position:relative;z-index:1;padding:1.5rem;
  background:linear-gradient(transparent,${d ? "rgba(7,9,15,.92)" : "rgba(255,255,255,.95)"} 40%);
}
.bento-card .tag{
  display:inline-block;font-size:.68rem;font-weight:700;letter-spacing:.1em;
  text-transform:uppercase;color:var(--on-accent);background:var(--accent);
  padding:.25rem .55rem;border-radius:6px;margin-bottom:.65rem;
}
.bento-card h3{font-size:1.45rem;margin-bottom:.35rem}
.bento-card p{color:var(--muted);font-size:.92rem;margin-bottom:1rem}

.svc-grid{display:grid;gap:1.25rem}
.svc-card{
  border:1px solid var(--line);border-radius:var(--radius-lg);overflow:hidden;
  background:var(--surface);display:flex;flex-direction:column;
}
.svc-card img{aspect-ratio:16/10;object-fit:cover;width:100%}
.svc-card .body{padding:1.35rem 1.4rem 1.5rem}
.svc-card .tag{
  font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;
  color:var(--accent);margin-bottom:.5rem;
}
.svc-card h3{font-size:1.35rem;font-weight:500;margin-bottom:.45rem}
.svc-card p{color:var(--muted);font-size:.92rem;margin:0}

.svc-list{display:grid;gap:0;border-top:1px solid var(--line)}
.svc-list article{display:grid;gap:.35rem;padding:1.5rem 0;border-bottom:1px solid var(--line)}
@media(min-width:700px){
  .svc-list article{grid-template-columns:120px 1fr auto;align-items:center;gap:1.5rem}
}
.svc-list .tag{font-family:var(--font-display);font-size:1.25rem;color:var(--accent)}
.svc-list h3{font-size:1.2rem;margin:0}
.svc-list p{color:var(--muted);margin:0;font-size:.92rem}

.marquee-wrap{overflow:hidden;border-block:1px solid var(--line);background:var(--ink-2);padding:1rem 0}
.marquee{
  display:flex;gap:2.5rem;width:max-content;animation:scroll 28s linear infinite;
  font-family:var(--font-display);font-weight:600;letter-spacing:.08em;
  text-transform:uppercase;color:var(--muted);
}
.marquee em{font-style:normal;color:var(--accent)}
@keyframes scroll{to{transform:translateX(-50%)}}

.split{display:grid;gap:2rem;align-items:center}
.split-media{border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--line);aspect-ratio:5/4}
.split-media img{width:100%;height:100%;object-fit:cover}
.split-copy p{color:var(--muted);margin-bottom:1rem}
.list-check li{position:relative;padding-left:1.5rem;margin-bottom:.55rem}
.list-check li::before{content:"→";position:absolute;left:0;color:var(--accent);font-weight:700}

.numbers{display:grid;grid-template-columns:repeat(2,1fr);gap:1rem}
.num-card{
  background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);
  padding:1.25rem;text-align:center;
}
.num-card strong{display:block;font-family:var(--font-display);font-size:1.85rem;margin-bottom:.25rem}
.num-card span{font-size:.78rem;color:var(--muted)}

.mosaic{display:grid;gap:.75rem;grid-template-columns:1fr 1fr}
.mosaic figure{border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);aspect-ratio:1}
.mosaic figure img{width:100%;height:100%;object-fit:cover}
@media(min-width:700px){.mosaic{grid-template-columns:repeat(3,1fr)}.bento{grid-template-columns:1fr 1fr}.bento-card.tall{grid-row:span 2}.svc-grid{grid-template-columns:repeat(3,1fr)}.numbers{grid-template-columns:repeat(4,1fr)}.split{grid-template-columns:1fr 1fr}}
@media(min-width:900px){.desktop-nav,.header-ctas{display:flex}.nav-toggle{display:none}}

/* DNA heroes */
.hero-collage{position:relative;min-height:100vh;padding:7rem 1.35rem 4rem;overflow:hidden;background:var(--ink)}
.collage-word{
  position:absolute;inset:18% 0 auto;text-align:center;
  font-family:var(--font-display);font-size:clamp(4rem,18vw,12rem);font-weight:700;
  letter-spacing:-.04em;color:var(--text);opacity:.06;pointer-events:none;line-height:.85;user-select:none;
}
.collage-frames{display:grid;grid-template-columns:1fr 1fr;gap:1rem;max-width:520px;margin:0 auto 2rem;position:relative;z-index:1}
.collage-frame{border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);aspect-ratio:3/4}
.collage-frame img{width:100%;height:100%;object-fit:cover}
.collage-frame.f2{transform:translateY(12%)}
.hero-collage .eyebrow,.hero-collage h1,.hero-collage .hero-lead,.hero-collage .hero-actions{position:relative;z-index:2;max-width:var(--max);margin-left:auto;margin-right:auto}

.hero-kinetic{
  min-height:100vh;display:flex;flex-direction:column;justify-content:center;
  padding:7rem 1.35rem 4rem;max-width:var(--max);margin:0 auto;
}
.kinetic-title{display:flex;flex-direction:column;gap:.05em;font-size:clamp(2.8rem,10vw,5.5rem);line-height:.95;margin-bottom:1.5rem}
.k-line{display:block}
.k-line.k-b{color:var(--accent)}

.hero-tech{
  position:relative;min-height:100vh;display:grid;gap:2rem;align-items:center;
  padding:7rem 1.35rem 4rem;max-width:var(--max);margin:0 auto;overflow:hidden;
}
.tech-glow{
  position:absolute;width:min(70vw,420px);height:min(70vw,420px);border-radius:50%;
  background:radial-gradient(circle,var(--accent-glow),transparent 70%);
  right:-5%;top:20%;pointer-events:none;filter:blur(8px);
}
.tech-orb{
  position:absolute;width:120px;height:120px;border-radius:50%;
  border:1px solid var(--accent);opacity:.35;right:12%;top:35%;pointer-events:none;
  animation:orb 8s ease-in-out infinite;
}
@keyframes orb{50%{transform:translateY(-16px) scale(1.05)}}
.hero-tech .tech-copy{position:relative;z-index:1}
.hero-tech .accent{color:var(--accent)}
.tech-visual{position:relative;z-index:1;border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--line)}
.tech-visual img{width:100%;aspect-ratio:4/3;object-fit:cover}
@media(min-width:900px){.hero-tech{grid-template-columns:1.1fr .9fr}}

.hero-soft{
  display:grid;gap:2rem;align-items:center;min-height:88vh;
  padding:7rem 1.35rem 4rem;max-width:var(--max);margin:0 auto;
}
.soft-card{border-radius:var(--radius-lg);overflow:hidden;border:1px solid var(--line);background:var(--surface)}
.soft-card img{width:100%;aspect-ratio:4/5;object-fit:cover}
@media(min-width:900px){.hero-soft{grid-template-columns:1fr 1fr}}

.page-top{padding:6.5rem 1.35rem 1.5rem}
.contact-layout{display:grid;gap:1.5rem}
@media(min-width:800px){.contact-layout{grid-template-columns:1.2fr .8fr}}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-lg);padding:1.5rem}
.field{margin-bottom:1rem}
.field label{
  display:block;font-size:.78rem;font-weight:600;color:var(--muted);
  margin-bottom:.4rem;text-transform:uppercase;letter-spacing:.06em;
}
.field input,.field textarea{
  width:100%;padding:.75rem 1rem;border-radius:var(--radius);border:1px solid var(--line);
  background:var(--ink);color:var(--text);font:inherit;
}
.quotes{display:grid;gap:1rem}
.quote{
  background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-lg);
  padding:1.35rem;font-size:1.05rem;
}
.quote footer{margin-top:.75rem;color:var(--muted);font-size:.85rem}

.site-footer{border-top:1px solid var(--line);padding:3rem 1.35rem 6rem;background:var(--ink-2)}
.footer-grid{max-width:var(--max);margin:0 auto;display:grid;gap:2rem}
@media(min-width:700px){.footer-grid{grid-template-columns:2fr 1fr 1fr}}
.tabbar{
  display:flex;position:fixed;bottom:0;left:0;right:0;z-index:90;
  background:${d ? "rgba(7,9,15,.94)" : "rgba(255,255,255,.94)"};
  backdrop-filter:blur(12px);border-top:1px solid var(--line);
  padding:.35rem .5rem calc(.35rem + env(safe-area-inset-bottom));
  justify-content:space-around;
}
.tabbar a{font-size:.65rem;color:var(--muted);text-align:center;padding:.4rem}
.tabbar a[aria-current="page"]{color:var(--accent)}
@media(min-width:900px){.tabbar{display:none}}

.reveal{
  opacity:0;transform:translateY(18px);
  transition:opacity var(--reveal-dur) ease,transform var(--reveal-dur) ease;
}
.reveal.is-visible{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){
  .reveal,.marquee,.tech-orb{animation:none!important;transition:none!important;opacity:1!important;transform:none!important}
}
`;
}

export function shellJs(): string {
  return sitePwaRuntimeJs() + `
document.addEventListener("DOMContentLoaded",()=>{document.querySelectorAll("[data-year]").forEach(el=>{el.textContent=String(new Date().getFullYear())});const header=document.querySelector(".site-header");if(header){const s=()=>header.classList.toggle("is-scrolled",window.scrollY>16);s();window.addEventListener("scroll",s,{passive:true})}const toggle=document.querySelector(".nav-toggle"),mobile=document.getElementById("mobileNav");if(toggle&&mobile){toggle.addEventListener("click",()=>{const o=mobile.classList.contains("is-open");if(o){mobile.classList.remove("is-open");mobile.setAttribute("hidden","");toggle.setAttribute("aria-expanded","false")}else{mobile.classList.add("is-open");mobile.removeAttribute("hidden");toggle.setAttribute("aria-expanded","true")}});mobile.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{if(window.innerWidth<900){mobile.classList.remove("is-open");mobile.setAttribute("hidden","");toggle.setAttribute("aria-expanded","false")}}))}const reveals=document.querySelectorAll(".reveal");if("IntersectionObserver" in window){const io=new IntersectionObserver((ents,obs)=>{ents.forEach(e=>{if(e.isIntersecting){e.target.classList.add("is-visible");obs.unobserve(e.target)}})},{threshold:.12});reveals.forEach(el=>io.observe(el))}else reveals.forEach(el=>el.classList.add("is-visible"));const form=document.getElementById("contact-form");if(form){form.addEventListener("submit",e=>{e.preventDefault();const fd=new FormData(form);const lines=[];["name","email","message"].forEach(k=>{const v=fd.get(k);if(v)lines.push(k[0].toUpperCase()+k.slice(1)+": "+v)});const text=lines.join("\\n")||"Hello";const num=String(document.body.getAttribute("data-wa")||"").replace(/\\D/g,"");if(!num){alert("Thanks.");return}window.open("https://wa.me/"+num+"?text="+encodeURIComponent(text),"_blank","noopener")})}});`;
}

function head(title: string, desc: string, fontsHref?: string, pwaHead?: string) {
  const fonts = fontsHref || "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@600;700;800&display=swap";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${E(title)}</title><meta name="description" content="${E(desc)}"/><meta property="og:title" content="${E(title)}"/><meta property="og:description" content="${E(desc)}"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="${fonts}" rel="stylesheet"/>
${pwaHead || ""}
<link rel="stylesheet" href="styles.css"/><script src="script.js" defer></script></head>`;
}
function chrome(c: ShellContent, cur: string) {
  const nav = c.nav
    .map((n) => {
      const badge =
        n.href === "cart.html"
          ? '<span class="goke-cart-badge goke-cart-count" style="display:none">0</span>'
          : "";
      return `<a href="${n.href}" class="${n.href === "cart.html" ? "goke-nav-cart" : ""}"${n.href === cur ? ' aria-current="page"' : ""}>${E(n.label)}${badge}</a>`;
    })
    .join("");
  const logo = c.logoUrl ? `<img src="${E(c.logoUrl)}" alt="${E(c.brand)}" width="40" height="40"/>` : "";
  const header = `<header class="site-header"><div class="nav-bar"><a href="index.html" class="brand" id="site-title" data-goke="link">${logo}<span>${E(c.brand)}</span></a>
<button type="button" class="nav-toggle" aria-label="Menu" aria-expanded="false" aria-controls="mobileNav"><span></span><span></span><span></span></button>
<nav class="desktop-nav site-nav" id="site-nav" data-goke="nav" aria-label="Main">${nav}</nav>
<div class="header-ctas">${c.shoppable ? `<a href="cart.html" class="btn btn-ghost btn-sm goke-nav-cart" data-goke="button">${c.cartMode === "booking" ? "Booking" : "Cart"}<span class="goke-cart-badge goke-cart-count" style="display:none">0</span></a>` : ""}<a href="${c.shoppable ? "cart.html" : "contact.html"}" class="btn btn-primary btn-sm" data-goke="button">${E(c.primaryCta)}</a></div>
<div class="mobile-nav" id="mobileNav" hidden>${nav}<a href="contact.html" class="cta">${E(c.primaryCta)}</a></div></div></header>`;
  const footer = `<footer class="site-footer"><div class="footer-grid"><div><a href="index.html" class="brand">${logo}<span>${E(c.brand)}</span></a><p>${E(c.footerBlurb)}</p></div>
<div class="footer-col"><h4>Explore</h4>${c.nav.map((n) => `<a href="${n.href}">${E(n.label)}</a>`).join("")}</div>
<div class="footer-col"><h4>Contact</h4><a href="contact.html">${E(c.primaryCta)}</a></div></div>
<div class="footer-bottom"><span>© <span data-year></span> ${E(c.brand)}</span><span>Built with gòke</span></div></footer>`;
  const tabItems = (c.nav?.length ? c.nav : [
    { href: "index.html", label: "Home" },
    { href: "services.html", label: "Services" },
    { href: "gallery.html", label: "Gallery" },
    { href: "contact.html", label: "Contact" },
  ]).slice(0, 4);
  const tabbar = `<nav class="tabbar mobile-tabbar" aria-label="Mobile">${tabItems
    .map((n) => `<a href="${n.href}"${n.href === cur ? ' aria-current="page"' : ""}>${E(n.label)}</a>`)
    .join("")}</nav>`;
  return { header, footer, tabbar };
}

export function contentFromProfile(
  profile: { name?: string; username?: string; bio?: string; profilePic?: string },
  opts: { waNumber?: string | null; galleryUrls: string[]; titles: string[]; nicheId: string; primaryCta?: string; brandPrimary?: string; products?: CatalogItem[] }
): ShellContent {
  const brand = profile.name || profile.username || "Business";
  const bio = (profile.bio || "").trim();
  const imgs = [...opts.galleryUrls.filter(Boolean)];
  while (imgs.length < 6) imgs.push("https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80");
  const titles = opts.titles.length ? opts.titles : ["Signature offer", "Core service", "Premium experience", "Consult"];
  const services = titles.slice(0, 4).map((title, i) => ({
    tag: `0${i + 1}`,
    title: title.slice(0, 48),
    body: bio ? bio.slice(0, 120) : "Crafted for clients who want clarity, quality, and a clear next step.",
    image: imgs[i % imgs.length],
  }));
  const plan = defaultPlanForNiche(opts.nicheId);
  const family = resolveTemplateFamily(opts.nicheId);
  const shoppable = isShoppableFamily(family.id);
  const cartMode = modeForFamily(family.id);
  const products: CatalogItem[] = (opts as { products?: CatalogItem[] }).products?.length
    ? (opts as { products: CatalogItem[] }).products
    : catalogFromTitles(titles, imgs, family.id);
  const cartAddLabel =
    cartMode === "booking" ? "Add to booking" : cartMode === "commerce" ? "Add to cart" : "Select";
  const cartCheckoutLabel =
    cartMode === "booking" ? "Book on WhatsApp" : "Checkout on WhatsApp";
  return {
    brand,
    logoUrl: profile.profilePic || "",
    kicker: brand,
    headlineLine1: brand.split(" ")[0] || brand,
    headlineLine2: "crafted with intention.",
    lead: bio.slice(0, 200) || `${brand} is built for clients who value clarity, craft, and a composed experience — from first look to final contact.`,
    primaryCta: opts.primaryCta || family.primaryCtaDefault,
    secondaryCta: "Explore",
    metrics: [
      { value: "01", label: "Discover" },
      { value: "02", label: "Experience" },
      { value: "03", label: "Connect" },
    ],
    marquee: titles.slice(0, 5).map((x) => x.slice(0, 32)),
    services,
    aboutTitle: `Why ${brand}`,
    aboutParagraphs: [bio.slice(0, 280) || `${brand} is built around trust, clarity, and results.`],
    aboutList: titles.slice(0, 4).map((t) => t.slice(0, 60)),
    aboutImage: imgs[1] || imgs[0],
    gallery: imgs.slice(0, 6).map((src, i) => ({ src, alt: titles[i] || brand })),
    quotes: bio ? [{ text: bio.slice(0, 140), author: brand }] : [],
    ctaTitle: "Ready when you are",
    ctaBody: `Message ${brand} — we respond on WhatsApp.`,
    footerBlurb: bio.slice(0, 120) || `${brand} on the open web.`,
    nav: plan.nav,
    waNumber: opts.waNumber || "",
    theme: themeForNiche(opts.nicheId, opts.brandPrimary),
    layout: layoutForNiche(opts.nicheId),
    plan,
    products,
    shoppable,
    cartMode,
    cartAddLabel,
    cartCheckoutLabel,
  };
}

export function parseShellContentJson(
  raw: string,
  fallback: ShellContent,
  nicheId?: string
): ShellContent {
  try {
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return fallback;
    const j = JSON.parse(m[0]) as Partial<ShellContent> & { plan?: Partial<SitePlan> };
    const plan = normalizeSitePlan(
      j.plan ? { ...fallback.plan, ...j.plan } : fallback.plan,
      nicheId || "general_business"
    );
    const nav = plan.nav?.length ? plan.nav : fallback.nav;
    return {
      ...fallback,
      ...j,
      metrics: j.metrics?.length ? j.metrics : fallback.metrics,
      services: j.services?.length ? j.services : fallback.services,
      gallery: j.gallery?.length ? j.gallery : fallback.gallery,
      marquee: j.marquee?.length ? j.marquee : fallback.marquee,
      aboutParagraphs: j.aboutParagraphs?.length ? j.aboutParagraphs : fallback.aboutParagraphs,
      aboutList: j.aboutList?.length ? j.aboutList : fallback.aboutList,
      quotes: j.quotes ?? fallback.quotes,
      nav,
      theme: fallback.theme,
      layout: fallback.layout,
      plan,
      waNumber: fallback.waNumber,
      logoUrl: (j as { logoUrl?: string }).logoUrl || fallback.logoUrl,
      brand: (j as { brand?: string }).brand || fallback.brand,
      products: (j as { products?: CatalogItem[] }).products?.length
        ? (j as { products: CatalogItem[] }).products
        : fallback.products,
      shoppable: fallback.shoppable,
      cartMode: fallback.cartMode,
      cartAddLabel: fallback.cartAddLabel,
      cartCheckoutLabel: fallback.cartCheckoutLabel,
    };
  } catch {
    return fallback;
  }
}

export function renderShellSite(
  c: ShellContent,
  nicheId?: string
): Record<string, string> {
  const niche = nicheId || "general_business";
  const dna = resolveDesignDna(niche);
  const desc = (c.lead || "").slice(0, 160);
  const family = resolveTemplateFamily(niche);
  const plan = c.plan || defaultPlanForNiche(niche);

  // Family owns multi-page IA (clinic doctors, estate properties, etc.)
  let nav = family.pages.map((p) => ({ href: p.file, label: p.title }));

  // Cart / booking in nav when shoppable
  if (c.shoppable && !nav.some((n) => n.href === "cart.html")) {
    const label = c.cartMode === "booking" ? "Booking" : "Cart";
    const contactIdx = nav.findIndex((n) => n.href === "contact.html");
    const entry = { href: "cart.html", label };
    if (contactIdx >= 0) nav.splice(contactIdx, 0, entry);
    else nav.push(entry);
  }

  const content: ShellContent = {
    ...c,
    nav,
    plan: { ...plan, nav },
    primaryCta: c.primaryCta || family.primaryCtaDefault,
  };

  const ch = chrome(content, "index.html");

  const aboutPs = content.aboutParagraphs
    .map((p) => `<p data-goke="text">${E(p)}</p>`)
    .join("");
  const aboutLi = content.aboutList
    .map((x) => `<li data-goke="text">${E(x)}</li>`)
    .join("");
  const mosaic = content.gallery
    .slice(0, 6)
    .map(
      (g) =>
        `<figure data-goke="container"><img src="${E(g.src)}" alt="${E(g.alt)}" loading="lazy" data-goke="image"/></figure>`
    )
    .join("");

  const pageShell = (file: string, title: string, body: string) => {
    const x = chrome(content, file);
    return `${head(title + " · " + content.brand, desc, content.theme.googleFontsHref, pwaHead)}<body data-wa="${E(content.waNumber)}" data-goke-cart-mode="${E(content.cartMode || "commerce")}"> ${x.header}<main><section class="page-top"><div class="section-inner"><h1 data-goke="heading">${E(title)}</h1><p data-goke="text"> ${E(content.lead)}</p></div></section> ${body}</main> ${x.footer}${x.tabbar}</body></html>`;
  };

  const aboutBody = `<section class="section" data-goke="section" data-section-name="about"><div class="section-inner split"><div class="split-media"><img src="${E(content.aboutImage)}" alt="" data-goke="image"/></div><div class="split-copy"><h2 data-goke="heading"> ${E(content.aboutTitle)}</h2>${aboutPs}<ul class="list-check"> ${aboutLi}</ul></div></div></section>`;

  const servicesBody = assembleServicesBody(plan, content);

  const galleryBody = `<section class="section" data-goke="section" data-section-name="gallery"><div class="section-inner"><div class="mosaic">${mosaic}</div></div></section>`;

  const contactBody = `<section class="section" data-goke="section" data-section-name="contact"><div class="section-inner contact-layout"><div class="panel"><h2 style="margin-bottom:1rem" data-goke="heading">${E(content.ctaTitle)}</h2><p style="color:var(--muted);margin-bottom:1.5rem" data-goke="text"> ${E(content.ctaBody)}</p><form id="contact-form"><div class="field"><label for="name">Name</label><input id="name" name="name" required data-goke="text"/></div><div class="field"><label for="email">Email</label><input id="email" name="email" type="email"/></div><div class="field"><label for="message">Message</label><textarea id="message" name="message" required></textarea></div><button type="submit" class="btn btn-primary" data-goke="button">Send via WhatsApp</button></form></div><div class="panel"><h3 data-goke="heading">${E(content.brand)}</h3><p style="color:var(--muted)" data-goke="text"> ${E(content.footerBlurb)}</p></div></div></section>`;

  const listingBody = `<section class="section" data-goke="section" data-section-name="listing"><div class="section-inner"><p class="section-label" data-goke="text">${E(family.label)}</p><h2 class="section-title" data-goke="heading">Browse</h2><div class="svc-grid"> ${content.services
    .map(
      (s) =>
        `<article class="svc-card reveal" data-goke="container"><img src="${E(s.image)}" alt=" ${E(s.title)}" loading="lazy" data-goke="image"/><div class="body"><p class="tag" data-goke="text">${E(s.tag)}</p><h3 data-goke="heading"> ${E(s.title)}</h3><p data-goke="text">${E(s.body)}</p><a href="contact.html" class="btn btn-ghost btn-sm" data-goke="button"> ${E(content.primaryCta)}</a></div></article>`
    )
    .join("")}</div></div></section>`;

  const teamBody = `<section class="section" data-goke="section" data-section-name="team"><div class="section-inner"><p class="section-label" data-goke="text">People</p><h2 class="section-title" data-goke="heading">The team</h2><div class="svc-grid">${content.services
    .slice(0, 4)
    .map(
      (s, i) =>
        `<article class="svc-card reveal" data-goke="container"><img src="${E(content.gallery[i % content.gallery.length]?.src || s.image)}" alt=" ${E(s.title)}" loading="lazy" data-goke="image"/><div class="body"><h3 data-goke="heading">${E(s.title)}</h3><p data-goke="text"> ${E(s.body)}</p></div></article>`
    )
    .join("")}</div></div></section>`;

  const proofBody = `<section class="section" data-goke="section" data-section-name="proof"><div class="section-inner"><p class="section-label" data-goke="text">Proof</p><h2 class="section-title" data-goke="heading">Results &amp; notes</h2><div class="quotes">${
    content.quotes.length
      ? content.quotes
          .map(
            (q) =>
              `<blockquote class="quote"><p data-goke="text">${E(q.text)}</p><footer data-goke="text">— ${E(q.author)}</footer></blockquote>`
          )
          .join("")
      : content.aboutParagraphs
          .map(
            (p) =>
              `<blockquote class="quote"><p data-goke="text">${E(p)}</p></blockquote>`
          )
          .join("")
  }</div><div class="numbers" style="margin-top:2rem">${content.metrics
    .map(
      (m) =>
        `<div class="num-card"><strong data-goke="text">${E(m.value)}</strong><span data-goke="text"> ${E(m.label)}</span></div>`
    )
    .join("")}</div></div></section>`;

  const files: Record<string, string> = {};
  const pwaInput = {
    name: content.brand,
    shortName: content.brand,
    description: content.lead || content.kicker,
    themeColor: content.theme.accent || content.theme.ink,
    backgroundColor: content.theme.ink,
    logoUrl: content.logoUrl,
  };
  const pwaHead = sitePwaHeadTags(pwaInput);
  Object.assign(files, buildSitePwaFiles(pwaInput));

  const indexMain = assembleHomeMain(content.plan, content);
  files["index.html"] =
    `${head(content.brand + " — " + content.kicker, desc, content.theme.googleFontsHref, pwaHead)}<body data-wa=" ${E(content.waNumber)}" data-goke-cart-mode=" ${E(content.cartMode || "commerce")}"> ${ch.header}<main>${indexMain}</main> ${ch.footer}${ch.tabbar}</body></html>`;

  const pages: FamilyPage[] = family.pages;
  for (const p of pages) {
    if (p.file === "index.html") continue;

    let body = aboutBody;
    if (p.role === "about") body = aboutBody;
    else if (p.role === "services")
      body = content.shoppable
        ? assembleListingBody(content, p.title)
        : servicesBody;
    else if (p.role === "gallery") body = galleryBody;
    else if (p.role === "contact") body = contactBody;
    else if (p.role === "listing") body = assembleListingBody(content, p.title);
    else if (p.role === "team") body = teamBody;
    else if (p.role === "booking" || p.file === "cart.html") {
      body =
        content.cartMode === "booking"
          ? assembleCartPageBody(content)
          : assembleCommerceCartBody(content);
    } else if (p.role === "proof" || p.role === "detail") body = proofBody;
    else body = servicesBody;

    files[p.file] = pageShell(p.file, p.title, body);
  }

  // Always emit mode-correct cart when shoppable
  if (content.shoppable) {
    const cartBody =
      content.cartMode === "booking"
        ? assembleCartPageBody(content)
        : assembleCommerceCartBody(content);
    files["cart.html"] = pageShell(
      "cart.html",
      content.cartMode === "booking" ? "Booking" : "Cart",
      cartBody
    );
  }

  // Commerce checkout only
  if (content.shoppable && content.cartMode === "commerce") {
    files["checkout.html"] = pageShell(
      "checkout.html",
      "Checkout",
      assembleCommerceCheckoutBody(content)
    );
  }

  // Contact fallback
  if (
    !files["contact.html"] &&
    !files["appointment.html"] &&
    !files["booking.html"]
  ) {
    files["contact.html"] = pageShell("contact.html", "Contact", contactBody);
  }

  files["styles.css"] =
    shellCss(content.theme, dna) +
    "\n" +
    BOOKING_CART_CSS +
    "\n" +
    AURELIA_CART_CSS +
    "\n" +
    sitePwaCss();

  const productsBoot = content.products?.length
    ? productsScriptTag(content.products)
        .replace(/^<script>/, "")
        .replace(/<\/script>$/, "")
    : "";

  files["script.js"] = ensureCommerceRuntime(
    (productsBoot ? productsBoot + "\n" : "") +
      shellJs() +
      (content.shoppable || (content.products && content.products.length)
        ? "\n" + COMMERCE_BOOKING_RUNTIME
        : "")
  );

  files["pages.json"] = JSON.stringify(
    {
      family: family.id,
      gokeTemplateId: family.gokeTemplateId,
      dna: dna.id,
      pages: pages.map((p) => ({ file: p.file, title: p.title, role: p.role })),
      plan: content.plan,
    },
    null,
    2
  );

  const mode = content.cartMode === "booking" ? "booking" : "commerce";
  const catalogFile = buildBookingCatalogJson(
    content.products || [],
    content.waNumber,
    content.cartMode === "brochure" ? "commerce" : mode
  );

  files["catalog.json"] = JSON.stringify(
    {
      ...catalogFile,
      shoppable: content.shoppable,
      addLabel: content.cartAddLabel || "Add to cart",
      checkoutLabel: content.cartCheckoutLabel || "Checkout on WhatsApp",
      cartNoun: content.cartMode === "booking" ? "booking" : "cart",
      updatedAt: new Date().toISOString(),
      items: content.products || [],
    },
    null,
    2
  );

  files["family.json"] = JSON.stringify(
    {
      id: family.id,
      label: family.label,
      gokeTemplateId: family.gokeTemplateId,
      primaryCta: family.primaryCtaDefault,
      dna: dna.id,
    },
    null,
    2
  );

  return files;
}
