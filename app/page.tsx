import { SiteHeader } from "./components/marketing/SiteHeader";
import { SiteFooter } from "./components/marketing/SiteFooter";
import { RebrandHero } from "./components/marketing/RebrandHero";
import { FromSocialSection } from "./components/marketing/FromSocialSection";
import { RebrandPricing } from "./components/marketing/RebrandPricing";
import { RebrandFAQ } from "./components/marketing/RebrandFAQ";
import { WhoBuildsGoke } from "./components/marketing/WhoBuildsGoke";

/**
 * Homepage order (fixed):
 * Hero (two paths) → #from-social-to-web-app → #pricing → #q-and-a → #who-builds-goke → footer
 * Forms live on /business and /professionals (not on home).
 */
export default function HomePage() {
  return (
    <div className="goke-home goke-marketing-shell">
      <SiteHeader />

      <main>
        <RebrandHero />
        <FromSocialSection />
        <RebrandPricing />
        <RebrandFAQ />
        <WhoBuildsGoke />

        {/* Anchor target for nav / sticky CTA — path chooser is the hero */}
        <div id="start-free" className="goke-container" style={{ paddingBottom: "2rem" }}>
          <p style={{ color: "var(--gk-muted)", fontSize: "0.95rem", margin: 0 }}>
            Choose a path above to start your free preview —{" "}
            <a href="/business" style={{ color: "var(--goke-ember)" }}>
              Business
            </a>{" "}
            or{" "}
            <a href="/professionals" style={{ color: "var(--goke-indigo)" }}>
              Professionals
            </a>
            .
          </p>
        </div>
      </main>

      <SiteFooter />

      <div className="goke-sticky-cta">
        <a href="/#start-free">Start free</a>
      </div>
    </div>
  );
}
