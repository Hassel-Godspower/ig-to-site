import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "../components/marketing/SiteHeader";
import { SiteFooter } from "../components/marketing/SiteFooter";
import { ProfessionalUpload } from "../components/marketing/ProfessionalUpload";
import { InstallDemoSheet } from "../components/marketing/InstallDemoSheet";

export const metadata: Metadata = {
  title: "Portfolio web app",
  description:
    "Turn your CV and LinkedIn into a portfolio Web Application. Free preview. ₦20,000 to launch.",
};

const OUTCOMES = [
  {
    title: "Your career journey, told well",
    body: "A clear timeline of roles and results.",
  },
  {
    title: "Proof of work",
    body: "Projects, publications and case studies.",
  },
  {
    title: "Bookings and consultations",
    body: "Let people schedule time with you.",
  },
  {
    title: "One link for everything",
    body: "Put it in your LinkedIn, email signature and CV.",
  },
  {
    title: "Installable",
    body: "Contacts keep your app on their home screen.",
  },
];

export default function ProfessionalsPathPage() {
  return (
    <div className="goke-home goke-path-professionals goke-marketing-shell">
      <SiteHeader />
      <main className="goke-path-page">
        <div className="goke-container">
          <p className="goke-eyebrow" style={{ color: "var(--goke-indigo)" }}>
            Professionals path
          </p>
          <h1
            className="goke-display"
            style={{
              fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
              margin: "0 0 0.75rem",
            }}
          >
            Turn your CV and LinkedIn into a portfolio Web Application.
          </h1>
          <p className="goke-hero-sub" style={{ marginBottom: "1.75rem" }}>
            Show what you can do beyond LinkedIn. Give your connections a place
            to explore your work and book time with you.
          </p>

          <div className="goke-path-layout">
            <div
              id="professionals-start"
              style={{
                padding: "1.25rem",
                borderRadius: "var(--goke-radius)",
                border: "1px solid var(--gk-border)",
                background: "var(--gk-surface)",
              }}
            >
              <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>
                Build my portfolio app (free preview)
              </h2>
              <p
                style={{
                  margin: "0 0 1rem",
                  fontSize: "0.875rem",
                  color: "var(--gk-muted)",
                }}
              >
                We read your CV or LinkedIn text only to generate your pages.
                Files are not shared or sold.
              </p>
              <ProfessionalUpload />
            </div>

            <aside aria-label="Phone preview demo">
              <div className="goke-phone">
                <div className="goke-phone-notch" />
                <div className="goke-phone-screen">
                  <div className="goke-phone-screen-inner">
                    <p className="goke-eyebrow" style={{ marginBottom: 6 }}>
                      Your portfolio app
                    </p>
                    <h3>Journey · Work · Book</h3>
                    <p>
                      A clean timeline of roles, projects, and a way for people
                      to book time with you — installable on any phone.
                    </p>
                  </div>
                  <InstallDemoSheet />
                  <div className="goke-phone-tabs">
                    <span>
                      <strong>○</strong>Home
                    </span>
                    <span>
                      <strong>○</strong>Journey
                    </span>
                    <span>
                      <strong>○</strong>Work
                    </span>
                    <span>
                      <strong>○</strong>Book
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          <h2 style={{ fontSize: "1.25rem", margin: "2.5rem 0 1rem" }}>
            What you get
          </h2>
          <div className="goke-steps" style={{ marginBottom: "2rem" }}>
            {OUTCOMES.map((o) => (
              <article key={o.title} className="goke-step">
                <h3>{o.title}</h3>
                <p>{o.body}</p>
              </article>
            ))}
          </div>

          <p style={{ color: "var(--gk-muted)", fontSize: "0.95rem" }}>
            Preview free · ₦20,000 to launch · ₦10,000 a year after.{" "}
            <Link href="/#pricing" style={{ color: "var(--goke-indigo)" }}>
              See pricing
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
