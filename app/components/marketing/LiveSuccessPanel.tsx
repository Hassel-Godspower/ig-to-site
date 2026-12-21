"use client";

type Props = {
  siteUrl: string;
  onDismiss?: () => void;
};

export function LiveSuccessPanel({ siteUrl, onDismiss }: Props) {
  const display = siteUrl.replace(/^https?:\/\//, "");
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(siteUrl)}`;
  const waShare = `https://wa.me/?text=${encodeURIComponent(
    `Check out my web app: ${siteUrl}`
  )}`;

  return (
    <div className="goke-live-panel" role="dialog" aria-labelledby="goke-live-title">
      <div className="goke-live-card">
        <p className="goke-live-kicker">You&apos;re live</p>
        <h2 id="goke-live-title">Your web app is published</h2>
        <p className="goke-live-url">
          <a href={siteUrl} target="_blank" rel="noreferrer">
            {display}
          </a>
        </p>

        <div className="goke-live-grid">
          <div className="goke-live-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code to open your site" width={180} height={180} />
            <span>Scan to open</span>
          </div>
          <div className="goke-live-install">
            <h3>Install on your phone</h3>
            <ol>
              <li>
                <strong>Android / Chrome:</strong> open your link, then use the
                browser menu → <em>Install app</em> or <em>Add to Home screen</em>.
              </li>
              <li>
                <strong>iPhone / Safari:</strong> tap Share →{" "}
                <em>Add to Home Screen</em>.
              </li>
            </ol>
            <div className="goke-live-actions">
              <a
                className="goke-btn goke-btn-primary"
                href={waShare}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on WhatsApp
              </a>
              <a
                className="goke-btn goke-btn-ghost"
                href={siteUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open live site
              </a>
            </div>
          </div>
        </div>

        {onDismiss && (
          <button type="button" className="goke-live-dismiss" onClick={onDismiss}>
            Continue editing
          </button>
        )}
      </div>
    </div>
  );
}
