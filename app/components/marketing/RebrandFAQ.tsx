const FAQS: { q: string; a: string }[] = [
  {
    q: "Is the preview really free?",
    a: "Yes. Generate, edit and preview as much as you like. You pay only when you publish.",
  },
  {
    q: "What does ₦20,000 cover?",
    a: "Your web app generation, the installable app, basic booking and a basic online store.",
  },
  {
    q: "Do I pay monthly?",
    a: "No. ₦20,000 once to launch, then ₦10,000 a year to keep it live.",
  },
  {
    q: "What happens if I don't renew?",
    a: "You get a 30-day grace period. After that your app is paused, not deleted, and you can always download your data.",
  },
  {
    q: "What are add-ons, and can I cancel them?",
    a: "Extra features such as leads, staff and tasks. Turn any on or off at any time. Your data stays when you turn one off.",
  },
  {
    q: "How do people install my app?",
    a: "They get a prompt on your site to add it to their home screen. On iPhone, we show a short guide. No app store needed.",
  },
  {
    q: "Do I need a website or domain?",
    a: "No. You get a link. A custom domain is an add-on.",
  },
  {
    q: "What if my app can't be published?",
    a: "You get your money back.",
  },
  {
    q: "Who owns my content?",
    a: "You do. You can export it at any time.",
  },
  {
    q: "Is it for business or for professionals?",
    a: "Both. Pick your path at the top of this page.",
  },
];

export function RebrandFAQ() {
  return (
    <section className="goke-section" id="q-and-a" aria-labelledby="faq-title">
      <div className="goke-container">
        <div className="goke-section-head">
          <h2 id="faq-title">Questions people ask</h2>
        </div>
        <div className="goke-faq">
          {FAQS.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p className="goke-faq-a">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
