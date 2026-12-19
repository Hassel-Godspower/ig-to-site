/**
 * Response headers for user-generated content served from /api/site/*.
 *
 * Threat: customer HTML/SVG is served from the same origin as the app (and the admin
 * cookie). If someone opens a malicious draft as a top-level page, its script would
 * run with that origin's privileges.
 *
 * Mitigation:
 *  - HTML opened as a top-level page gets a CSP sandbox WITHOUT allow-same-origin, so
 *    it runs in an opaque origin and cannot read cookies or call same-origin APIs.
 *  - HTML inside our own preview/editor iframe is exempt, because the editor needs
 *    same-origin access to the iframe document. That gap is closed properly only by
 *    serving user content from a separate origin (e.g. preview.<your-domain>).
 *  - SVG is served with a locked-down CSP so embedded script cannot run.
 *  - nosniff everywhere.
 */

const HTML_TOP_LEVEL_SANDBOX =
  "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals";

const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

export function siteResponseHeaders(opts: {
  /** Lower-case extension including the dot, e.g. ".html" */
  ext: string;
  /** Value of the Sec-Fetch-Dest request header, if any */
  secFetchDest: string | null;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
  };

  if (opts.ext === ".svg") {
    headers["Content-Security-Policy"] = SVG_CSP;
    return headers;
  }

  if (opts.ext === ".html" || opts.ext === ".htm") {
    const dest = (opts.secFetchDest || "").toLowerCase();
    const framed = dest === "iframe" || dest === "frame";
    if (!framed) {
      headers["Content-Security-Policy"] = HTML_TOP_LEVEL_SANDBOX;
    }
  }

  return headers;
}
