const WA = "https://wa.me/2347065341105";

export function WhoBuildsGoke() {
  return (
    <section
      className="goke-section goke-section-alt"
      id="who-builds-goke"
      aria-labelledby="who-builds-title"
    >
      <div className="goke-container goke-who">
        <div className="goke-section-head">
          <h2 id="who-builds-title">Built by people who build for business</h2>
        </div>
        <p>
          gòke is built by HighValue Solutions, a software studio that makes
          websites and business software that help businesses grow. We built gòke
          because most businesses already have an audience on social media but
          nowhere of their own to send it.
        </p>
        <p style={{ marginTop: "1.25rem" }}>
          <a
            href={WA}
            target="_blank"
            rel="noopener noreferrer"
            className="goke-btn goke-btn-primary"
          >
            Talk to us on WhatsApp
          </a>
        </p>
      </div>
    </section>
  );
}
