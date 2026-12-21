import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "../components/marketing/SiteHeader";
import { SiteFooter } from "../components/marketing/SiteFooter";
import { HeroUpload } from "../components/marketing/HeroUpload";

export const metadata: Metadata = {
  title: "Business web app",
  description:
    "Turn your social presence into a Business Operating Web App. Free preview. ₦20,000 to launch.",
};

const OUTCOMES = [
  {
    title: "Take orders and bookings 24/7",
    body: "Customers book or order from their phone.",
  },
  {
    title: "Never lose a lead",
    body: "Every enquiry lands in one inbox you can follow up.",
  },
  {
    title: "Know what is happening",
    body: "Orders, bookings and leads in a simple dashboard.",
  },
  {
    title: "Run your team",
    body: "Assign tasks and track staff. (Add-on)",
  },
  {
    title: "Follow up automatically",
    body: "Reminders and prospect follow-ups. (Add-on)",
  },
  {
    title: "Look established",
    body: "Your own installable app, not just a bio link.",
  },
];

export default function BusinessPathPage() {
  return (
    <div className="goke-home goke-path-business">
      <SiteHeader />
      <main className="goke-path-page">
        <div className="goke-container">
          <p className="goke-eyebrow" style={{ color: "var(--goke-ember)" }}>
            Business path
          </p>
          <h1 className="goke-display" style={{ fontSize: "clamp(1.75rem, 4vw, 2.5rem)", margin: "0 0 0.75rem" }}>
            Turn your social presence into a Business Operating Web App.
          </h1>
          <p className="goke-hero-sub" style={{ marginBottom: "1.5rem" }}>
            Make deals while you sleep. Give your customers a professional
            platform to engage with your business, and run everything from one
            app.
          </p>

          <div
            id="business-start"
            style={{
              marginBottom: "2.5rem",
              padding: "1.25rem",
              borderRadius: "var(--goke-radius)",
              border: "1px solid var(--gk-border)",
              background: "var(--gk-surface)",
            }}
          >
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.15rem" }}>
              Build my business app (free preview)
            </h2>
            <HeroUpload />
          </div>

          <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>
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
            <Link href="/#pricing" style={{ color: "var(--goke-ember)" }}>
              See pricing
            </Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
