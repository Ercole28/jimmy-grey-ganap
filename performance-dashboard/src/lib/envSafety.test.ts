import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)
      ? [full]
      : [];
  });
}

describe("env safety", () => {
  it("never reads the whole import.meta.env object (Vite would bundle every VITE_ variable, secrets included)", () => {
    const offenders = sourceFiles(SRC).filter((f) =>
      // `import.meta.env` not followed by `.SOMETHING` — e.g. `const env = import.meta.env`
      /import\.meta\.env(?!\.\w)/.test(
        readFileSync(f, "utf-8").replace(/\/\/.*$/gm, ""),
      ),
    );
    expect(offenders.map((f) => path.relative(SRC, f))).toEqual([]);
  });
});
