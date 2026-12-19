import { describe, it, expect } from "vitest";
import { siteResponseHeaders } from "../lib/siteHeaders";

describe("siteResponseHeaders", () => {
  it("sandboxes HTML opened as a top-level page", () => {
    const h = siteResponseHeaders({ ext: ".html", secFetchDest: "document" });
    expect(h["Content-Security-Policy"]).toContain("sandbox");
    expect(h["Content-Security-Policy"]).not.toContain("allow-same-origin");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("sandboxes HTML when the fetch destination is unknown (safe default)", () => {
    const h = siteResponseHeaders({ ext: ".html", secFetchDest: null });
    expect(h["Content-Security-Policy"]).toContain("sandbox");
  });

  it("leaves HTML alone inside the preview/editor iframe", () => {
    const h = siteResponseHeaders({ ext: ".html", secFetchDest: "iframe" });
    expect(h["Content-Security-Policy"]).toBeUndefined();
  });

  it("locks down SVG everywhere", () => {
    const h = siteResponseHeaders({ ext: ".svg", secFetchDest: "iframe" });
    expect(h["Content-Security-Policy"]).toContain("default-src 'none'");
  });

  it("only adds nosniff for other assets", () => {
    const h = siteResponseHeaders({ ext: ".css", secFetchDest: "style" });
    expect(h).toEqual({ "X-Content-Type-Options": "nosniff" });
  });
});
