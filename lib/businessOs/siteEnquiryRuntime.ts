/**
 * Client runtime for generated sites: contact form → Business OS enquiry API
 * (+ keep WhatsApp open when data-wa is set).
 *
 * Injected into script.js and body data attributes via stampBusinessOsOnSiteFiles.
 */

export const SITE_ENQUIRY_RUNTIME = `
/* goke Business OS — website enquiry */
(function(){
  function jobId(){
    try{return (document.body&&document.body.getAttribute("data-goke-job"))||"";}catch(e){return "";}
  }
  function apiBase(){
    try{
      var b=(document.body&&document.body.getAttribute("data-goke-api"))||"";
      if(b) return b.replace(/\\/$/,"");
    }catch(e){}
    return "";
  }
  function endpoint(){
    var id=jobId();
    if(!id) return "";
    var base=apiBase();
    var path="/api/site/"+encodeURIComponent(id)+"/enquiry";
    return base?base+path:path;
  }
  async function postEnquiry(payload){
    var url=endpoint();
    if(!url) return {ok:false,skipped:true};
    try{
      var res=await fetch(url,{
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify(payload),
        mode:"cors",
        credentials:"omit"
      });
      return {ok:res.ok,status:res.status};
    }catch(e){
      return {ok:false,error:String(e&&e.message||e)};
    }
  }
  function openWa(text){
    var num=String((document.body&&document.body.getAttribute("data-wa"))||"").replace(/\\D/g,"");
    if(!num) return false;
    window.open("https://wa.me/"+num+"?text="+encodeURIComponent(text),"_blank","noopener,noreferrer");
    return true;
  }
  function bindForm(form){
    if(!form||form.__gokeEnquiry) return;
    form.__gokeEnquiry=true;
    form.addEventListener("submit",function(e){
      e.preventDefault();
      var fd=new FormData(form);
      var data={
        name:String(fd.get("name")||"").trim(),
        email:String(fd.get("email")||"").trim(),
        phone:String(fd.get("phone")||"").trim(),
        message:String(fd.get("message")||fd.get("notes")||"").trim()
      };
      if(!data.name&&!data.email&&!data.phone){
        alert("Please enter your name, email, or phone.");
        return;
      }
      var lines=[];
      if(data.name) lines.push("Name: "+data.name);
      if(data.email) lines.push("Email: "+data.email);
      if(data.phone) lines.push("Phone: "+data.phone);
      if(data.message) lines.push("Message: "+data.message);
      var text=lines.join("\\n")||"Hello";

      var btn=form.querySelector('[type="submit"]');
      var prev=btn?btn.textContent:"";
      if(btn){btn.disabled=true;btn.textContent="Sending…";}
      postEnquiry(data).then(function(r){
        if(btn){btn.disabled=false;btn.textContent=prev||"Send";}
        if(r&&r.ok){
          try{form.reset();}catch(e){}
          var note=form.querySelector("[data-enquiry-status]");
          if(note) note.textContent="Thanks — we received your message.";
          else alert("Thanks — we received your message.");
        } else {
          var note2=form.querySelector("[data-enquiry-status]");
          if(note2) note2.textContent="Could not send. Try WhatsApp or email.";
          openWa(text);
        }
      });
    });
  }
  function boot(){
    var form=document.getElementById("contact-form")||document.getElementById("goke-enquiry-form");
    if(form) bindForm(form);
    document.querySelectorAll("form[data-goke-enquiry]").forEach(bindForm);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot);
  else boot();
})();
`;

/** Minimal contact block injected when the generated site has no form. */
const DEFAULT_CONTACT_FORM_HTML = `
<section id="goke-contact" data-goke-injected-form style="margin:3rem auto;max-width:32rem;padding:1.5rem;border:1px solid rgba(0,0,0,.08);border-radius:1rem;background:#fff">
  <h2 style="margin:0 0 .35rem;font-size:1.25rem">Get in touch</h2>
  <p style="margin:0 0 1rem;opacity:.7;font-size:.95rem">Send a message — it goes straight to the business dashboard.</p>
  <form id="contact-form" data-goke-enquiry style="display:grid;gap:.75rem">
    <p data-enquiry-status class="goke-enquiry-status" style="font-size:.9rem;opacity:.75;min-height:1.2em;margin:0"></p>
    <label style="display:grid;gap:.25rem;font-size:.85rem">Name
      <input name="name" autocomplete="name" style="padding:.65rem .75rem;border-radius:.5rem;border:1px solid rgba(0,0,0,.15);font:inherit"/>
    </label>
    <label style="display:grid;gap:.25rem;font-size:.85rem">Email
      <input name="email" type="email" autocomplete="email" style="padding:.65rem .75rem;border-radius:.5rem;border:1px solid rgba(0,0,0,.15);font:inherit"/>
    </label>
    <label style="display:grid;gap:.25rem;font-size:.85rem">Phone / WhatsApp
      <input name="phone" type="tel" autocomplete="tel" style="padding:.65rem .75rem;border-radius:.5rem;border:1px solid rgba(0,0,0,.15);font:inherit"/>
    </label>
    <label style="display:grid;gap:.25rem;font-size:.85rem">Message
      <textarea name="message" rows="4" style="padding:.65rem .75rem;border-radius:.5rem;border:1px solid rgba(0,0,0,.15);font:inherit;resize:vertical"></textarea>
    </label>
    <button type="submit" style="padding:.75rem 1rem;border:none;border-radius:.75rem;background:#1a1f18;color:#fff;font:inherit;font-weight:600;cursor:pointer">Send message</button>
  </form>
</section>
`;

/**
 * Stamp job id + API base on HTML bodies, ensure a contact form exists,
 * and append enquiry runtime to script.js.
 * Call after generateSite() when jobId is known.
 */
export function stampBusinessOsOnSiteFiles(
  files: Record<string, string>,
  opts: { jobId: string; apiBase?: string }
): Record<string, string> {
  const jobId = String(opts.jobId || "").trim();
  if (!jobId) return files;

  const apiBase = (opts.apiBase || process.env.BASE_URL || "")
    .replace(/\/$/, "")
    .trim();

  const out: Record<string, string> = { ...files };

  // Prefer index.html for form injection; fall back to first html file
  const htmlNames = Object.keys(out).filter(
    (n) => n.endsWith(".html") && typeof out[n] === "string"
  );
  const primaryHtml =
    htmlNames.find((n) => /(^|\/)index\.html$/i.test(n)) || htmlNames[0];

  for (const [name, content] of Object.entries(out)) {
    if (!name.endsWith(".html") || typeof content !== "string") continue;
    let html = content;

    // Ensure body has data-goke-job (and optional absolute API for static hosts)
    if (/<body\b/i.test(html)) {
      if (!/data-goke-job=/i.test(html)) {
        html = html.replace(
          /<body(\s[^>]*)?>/i,
          (m) =>
            m.replace(/>$/, "") +
            ` data-goke-job="${jobId}"` +
            (apiBase ? ` data-goke-api="${apiBase}"` : "") +
            ">"
        );
      } else {
        html = html.replace(
          /data-goke-job="[^"]*"/i,
          `data-goke-job="${jobId}"`
        );
        if (apiBase && !/data-goke-api=/i.test(html)) {
          html = html.replace(
            /data-goke-job="[^"]*"/i,
            (m) => `${m} data-goke-api="${apiBase}"`
          );
        }
      }
    }

    // Status line under existing contact form if missing
    if (
      /id=["']contact-form["']/i.test(html) &&
      !/data-enquiry-status/i.test(html)
    ) {
      html = html.replace(
        /(id=["']contact-form["'][^>]*>)/i,
        `$1\n<p data-enquiry-status class="goke-enquiry-status" style="font-size:.9rem;opacity:.75;min-height:1.2em"></p>`
      );
    }

    // Inject default form once on primary page if site has no enquiry form
    if (
      name === primaryHtml &&
      !/id=["']contact-form["']/i.test(html) &&
      !/id=["']goke-enquiry-form["']/i.test(html) &&
      !/data-goke-enquiry/i.test(html) &&
      !/data-goke-injected-form/i.test(html)
    ) {
      if (/<\/body>/i.test(html)) {
        html = html.replace(
          /<\/body>/i,
          `${DEFAULT_CONTACT_FORM_HTML}\n</body>`
        );
      } else {
        html = html + DEFAULT_CONTACT_FORM_HTML;
      }
    }

    out[name] = html;
  }

  // Append runtime once
  const prevJs = out["script.js"] || "";
  if (!prevJs.includes("goke Business OS — website enquiry")) {
    out["script.js"] = prevJs.trim() + "\n" + SITE_ENQUIRY_RUNTIME;
  }

  return out;
}
