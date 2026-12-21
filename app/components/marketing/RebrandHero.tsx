import Link from "next/link";

export function RebrandHero() {
  return (
    <section className="goke-hero" aria-labelledby="goke-hero-title">
      <div className="goke-container">
        <p className="goke-eyebrow">From social presence to a web app you own</p>
        <h1 id="goke-hero-title">
          Turn your online presence into an app people install.
        </h1>
        <p className="goke-hero-sub">
          gòke builds a branded web app from your Instagram, LinkedIn or CV, with
          bookings, orders and enquiries built in. Preview it free. Pay once to
          publish.
        </p>

        <p className="goke-prompt">Which one are you?</p>

        <div className="goke-path-grid">
          <Link
            href="/business"
            className="goke-path-card goke-path-business"
            aria-label="Build my business app"
          >
            <span className="goke-path-tag">For business owners</span>
            <h2>Turn your social presence into a Business Operating Web App.</h2>
            <p>
              Make deals while you sleep. Track orders and bookings, monitor
              leads and staff, assign tasks and follow up on prospects.
            </p>
            <span className="goke-path-cta">Build my business app →</span>
          </Link>

          <Link
            href="/professionals"
            className="goke-path-card goke-path-professionals"
            aria-label="Build my portfolio app"
          >
            <span className="goke-path-tag">For career professionals</span>
            <h2>
              Turn your CV and LinkedIn into a portfolio Web Application.
            </h2>
            <p>
              Show your capabilities and work beyond LinkedIn. Display your
              career journey. Take bookings and consultations.
            </p>
            <span className="goke-path-cta">Build my portfolio app →</span>
          </Link>
        </div>

        <p className="goke-trust-strip">
          Free preview · ₦20,000 to launch · ₦10,000 a year after · Installs on
          any phone
        </p>
      </div>
    </section>
  );
}
