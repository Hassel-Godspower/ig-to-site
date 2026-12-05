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
        openWa(text);
        if(r.ok){
          try{form.reset();}catch(e){}
          var note=form.querySelector("[data-enquiry-status]");
          if(note) note.textContent="Received — we will follow up shortly.";
        }else if(!r.skipped){
          /* WhatsApp still opened; CRM write failed silently for visitor */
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

/**
 * Stamp job id + API base on HTML bodies and append enquiry runtime to script.js.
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

    // Status line under contact form if missing
    if (
      /id=["']contact-form["']/i.test(html) &&
      !/data-enquiry-status/i.test(html)
    ) {
      html = html.replace(
        /(id=["']contact-form["'][^>]*>)/i,
        `$1\n<p data-enquiry-status class="goke-enquiry-status" style="font-size:.9rem;opacity:.75;min-height:1.2em"></p>`
      );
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
