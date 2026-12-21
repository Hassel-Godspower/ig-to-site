import Link from "next/link";
import Image from "next/image";

const WA = "https://wa.me/2347065341105";
const TEL = "+2347065341105";

export function SiteFooter() {
  return (
    <footer className="gk-footer">
      <div className="gk-container">
        <div className="gk-footer-grid">
          <div>
            <div className="gk-logo" style={{ marginBottom: "0.75rem" }}>
              <Image
                src="/icons/icon-192.png"
                alt=""
                width={28}
                height={28}
                className="gk-logo-img"
              />
              <span className="gk-logo-word">gòke</span>
            </div>
            <p className="gk-footer-tagline">
              From social presence to a web app you own.
            </p>
            <p className="gk-footer-by">
              A product of <strong>HighValue Solutions</strong>
            </p>
            <p className="gk-footer-contact">
              <a href={WA} target="_blank" rel="noopener noreferrer">
                WhatsApp {TEL}
              </a>
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <Link href="/business">Business</Link>
            <Link href="/professionals">Professionals</Link>
            <a href="/#pricing">Pricing</a>
          </div>
          <div>
            <h4>Help</h4>
            <a href="/#q-and-a">Q&amp;A</a>
            <Link href="/how-to-export">How to export Instagram</Link>
            <a href={WA} target="_blank" rel="noopener noreferrer">
              Support
            </a>
          </div>
          <div>
            <h4>Company</h4>
            <Link href="/founder">Founder</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </div>
        </div>
        <div className="gk-footer-bottom">
          <span>© {new Date().getFullYear()} HighValue Solutions</span>
          <nav className="gk-footer-bottom-nav" aria-label="Company">
            <span>gòke by HighValue</span>
          </nav>
        </div>
      </div>
    </footer>
  );
}
