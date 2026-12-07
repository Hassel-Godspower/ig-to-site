import { NICHE_BLUEPRINTS, type NicheId } from "@/lib/nicheBlueprints";
import { NextRequest, NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { createJob } from "@/lib/jobStore";
import { generateSite } from "@/lib/generateSite";
import { saveSiteFiles, saveSiteFile } from "@/lib/siteStore";
import type { InstagramProfile } from "@/lib/parseInstagramExport";
import { enrichFromHandle } from "@/lib/instagramEnrich";
import { enrichViaSocialIntelligence } from "@/lib/instagramEnrich.local-patch";
import { stampBusinessOsOnSiteFiles } from "@/lib/businessOs/siteEnquiryRuntime";

const NICHES = NICHE_BLUEPRINTS.map((b) => b.id) as readonly NicheId[];
const NICHES_SET = new Set<string>(NICHES as unknown as string[]);

function sanitizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9._]/g, "")
    .slice(0, 30);
}

function displayNameFromHandle(handle: string): string {
  const base = handle.replace(/[._]+/g, " ").trim();
  return base
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** Only used when live enrich fails */
function templateProfile(
  handle: string,
  nicheHint: string
): InstagramProfile {
  const name = displayNameFromHandle(handle);
  return {
    username: handle,
    name,
    bio: `${name} (@${handle})\n${nicheHint.replace(/_/g, " ")}`,
    posts: [
      { caption: `${name}\nWelcome — explore what we offer.`, imageUrls: [] },
      { caption: "Services\nBuilt around what our clients need.", imageUrls: [] },
      { caption: "Gallery\nA look at our work.", imageUrls: [] },
    ],
    mediaUrls: [],
  };
}

function isThin(profile: InstagramProfile): boolean {
  const bio = (profile.bio || "").trim();
  const media = profile.mediaUrls?.length || 0;
  const posts =
    profile.posts?.filter(
      (p) =>
        (p.caption && p.caption.trim().length > 8) ||
        (p.imageUrls?.length || 0) > 0
    ).length || 0;
  return bio.length < 24 || media < 2 || posts < 1;
}

function mergePreferReal(
  base: InstagramProfile,
  extra: InstagramProfile
): InstagramProfile {
  return {
    ...base,
    name:
      (extra.name && extra.name.length >= (base.name || "").length
        ? extra.name
        : base.name) ||
      extra.name ||
      base.name,
    bio:
      (extra.bio && extra.bio.length > (base.bio || "").length
        ? extra.bio
        : base.bio) ||
      extra.bio ||
      base.bio,
    posts:
      (extra.posts?.length || 0) > (base.posts?.length || 0)
        ? extra.posts
        : base.posts,
    mediaUrls: [
      ...new Set([...(base.mediaUrls || []), ...(extra.mediaUrls || [])]),
    ].slice(0, 24),
    profilePicUrl: base.profilePicUrl || extra.profilePicUrl,
    logoUrl:
      base.logoUrl ||
      extra.logoUrl ||
      base.profilePicUrl ||
      extra.profilePicUrl,
    brandColor: base.brandColor || extra.brandColor,
    externalUrl: base.externalUrl || extra.externalUrl,
    category: base.category || extra.category,
  };
}

/** Ensure generated HTML has data-goke hooks for the visual editor */
function stampEditableHooks(html: string): string {
  let out = html;
  out = out.replace(
    /<(h[1-6])(\s)(?![^>]*data-goke)/gi,
    '<$1 data-goke="heading"$2'
  );
  out = out.replace(/<(h[1-6])>/gi, '<$1 data-goke="heading">');
  out = out.replace(/<(p)(\s)(?![^>]*data-goke)/gi, '<$1 data-goke="text"$2');
  out = out.replace(/<(p)>/gi, '<$1 data-goke="text">');
  out = out.replace(
    /<(img)(\s)(?![^>]*data-goke)/gi,
    '<$1 data-goke="image"$2'
  );
  out = out.replace(
    /<(button)(\s)(?![^>]*data-goke)/gi,
    '<$1 data-goke="button"$2'
  );
  out = out.replace(/<(button)>/gi, '<$1 data-goke="button">');
  out = out.replace(
    /<(section)(\s)(?![^>]*data-goke)/gi,
    '<$1 data-goke="section"$2'
  );
  out = out.replace(/<(section)>/gi, '<$1 data-goke="section">');
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const handle = sanitizeHandle(String(body.handle || ""));
    if (handle.length < 2) {
      return NextResponse.json(
        { error: "Enter a valid Instagram handle (e.g. yourbrand)." },
        { status: 400 }
      );
    }

    const nicheRaw = String(body.niche || "general_business");
    const niche = NICHES_SET.has(String(nicheRaw))
      ? nicheRaw
      : "general_business";

    let profile: InstagramProfile;
    let enrichSource = "template";

    // 1) Existing enricher (selfhost / web_profile / html / proxy)
    const enriched = await enrichFromHandle(handle);
    if (enriched?.profile) {
      profile = enriched.profile;
      enrichSource = enriched.source;

      if ((profile.bio || "").length < 12) {
        profile.bio =
          `${profile.bio || profile.name}\n${niche.replace(/_/g, " ")}`.trim();
      }
    } else {
      profile = templateProfile(handle, niche);
    }

    // 2) Local social intelligence when thin or template
    if (enrichSource === "template" || isThin(profile)) {
      try {
        const social = await enrichViaSocialIntelligence(handle);
        if (social?.profile) {
          profile = mergePreferReal(
            profile,
            social.profile as InstagramProfile
          );
          enrichSource =
            enrichSource === "template"
              ? social.source
              : `${enrichSource}+${social.source}`;
        }
      } catch {
        // keep existing profile; never invent
      }
    }

    // Optional client overrides
    if (body.name) profile.name = String(body.name).trim();
    if (body.bio) profile.bio = String(body.bio).trim();
    if (body.brandColor && /^#[0-9a-fA-F]{6}$/.test(String(body.brandColor))) {
      profile.brandColor = String(body.brandColor);
    }

    (profile as InstagramProfile & { nicheHint?: string }).nicheHint = niche;

    // Generate site files
    let files = await generateSite(profile);

    // Visual editor hooks on HTML
    for (const [k, v] of Object.entries(files)) {
      if (k.endsWith(".html") && typeof v === "string") {
        files[k] = stampEditableHooks(v);
      }
    }

    // Brand color into CSS
    if (profile.brandColor && files["styles.css"]) {
      const hex = profile.brandColor;
      let css = files["styles.css"];
      css = css.replace(
        /--goke-primary\s*:\s*#[0-9a-fA-F]{3,8}/gi,
        `--goke-primary:${hex}`
      );
      css = css.replace(
        /--primary\s*:\s*#[0-9a-fA-F]{3,8}/gi,
        `--primary:${hex}`
      );
      if (!css.includes("--goke-primary")) {
        css = `:root{--goke-primary:${hex};--primary:${hex};}\n` + css;
      } else if (
        !css.trimStart().startsWith(":root") ||
        !css.includes(`--goke-primary:${hex}`)
      ) {
        css = `:root{--goke-primary:${hex};--primary:${hex};}\n` + css;
      }
      files["styles.css"] = css;
    }

    // Logo / profile pic into brand mark
    const logo = profile.logoUrl || profile.profilePicUrl;
    if (logo) {
      for (const key of Object.keys(files)) {
        if (!key.endsWith(".html")) continue;
        let html = files[key];
        if (!html.includes(logo) && html.includes("brand-logo")) {
          html = html.replace(
            /src="[^"]*"(\s[^>]*class="[^"]*brand-logo)/,
            `src="${logo}"$1`
          );
        }
        if (!html.includes("brand-logo") && html.includes('class="brand"')) {
          html = html.replace(
            /(<a[^>]*class="brand"[^>]*>)/i,
            `$1<img class="brand-logo site-logo" src="${logo}" alt="" width="40" height="40" data-goke="image" />`
          );
        }
        files[key] = html;
      }
    }

    // Job id first, then Business OS stamp (data-goke-job + enquiry runtime)
    const jobId = nanoid(12);
    files = stampBusinessOsOnSiteFiles(files, {
      jobId,
      apiBase: process.env.BASE_URL,
    });

    await saveSiteFiles(jobId, files);

    await saveSiteFile(
      jobId,
      "editor-meta.json",
      JSON.stringify(
        {
          editorMode: "simple",
          handle,
          niche,
          createdVia: "handle",
          enrichSource,
          brandColor: profile.brandColor || null,
          name: profile.name,
          hasBio: Boolean(profile.bio),
          postCount: profile.posts?.length || 0,
        },
        null,
        2
      )
    );

    try {
      await createJob({
        id: jobId,
        status: "draft",
        parsedUsername: handle,
        editorMode: "simple",
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/editor_mode/i.test(msg)) {
        await createJob({ id: jobId, status: "draft", parsedUsername: handle });
      } else throw e;
    }

    return NextResponse.json({
      jobId,
      defaultUsername: handle,
      editorMode: "simple",
      enrichSource,
      brandColor: profile.brandColor || null,
      name: profile.name,
      hasProfilePic: Boolean(profile.profilePicUrl),
      postCount: profile.posts?.length || 0,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
