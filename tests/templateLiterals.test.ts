import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

// Regression: a copy/paste pipeline once rewrote pairs of "$" characters as the math
// delimiters \( and \), turning `${a}${b}` into `\( {a} \){b}` and silently breaking
// generated customer sites and payment URLs.
const MANGLED = /\\\( *\{|\\\) *\{/;
const ROOTS = ["lib", "app", "src"];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

describe("source hygiene", () => {
  it("contains no mangled template literals", () => {
    const offenders: string[] = [];
    for (const root of ROOTS) {
      for (const file of walk(join(process.cwd(), root))) {
        readFileSync(file, "utf8")
          .split("\n")
          .forEach((line, i) => {
            if (MANGLED.test(line)) offenders.push(`${file}:${i + 1}`);
          });
      }
    }
    expect(offenders).toEqual([]);
  });
});
