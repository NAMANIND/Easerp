import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : []; });

/** "use client" only works as the very first statement. An import above it silently breaks the page in the browser,
 *  and the type checker does not notice, so this test does. */
describe("'use client' directives", () => {
  it("come before everything else in every file that has one", () => {
    const bad: string[] = [];
    for (const p of walk("src")) {
      const text = readFileSync(p, "utf8");
      if (!/^\s*["']use client["']/m.test(text)) continue;
      const first = text.split("\n").map((l) => l.trim()).find((l) => l && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith("*"));
      if (!/^["']use client["'];?$/.test(first ?? "")) bad.push(p);
    }
    expect(bad).toEqual([]);
  });
});
