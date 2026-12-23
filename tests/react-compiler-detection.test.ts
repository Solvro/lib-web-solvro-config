import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";

import { hasReactCompiler } from "../src/utils/has-react-compiler";

async function detect(
  config?: string,
  file = "next.config.ts",
  devDependencies: Record<string, string> = { next: "16" },
) {
  const dir = mkdtempSync(path.join(tmpdir(), "rc-"));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ devDependencies }),
  );
  if (config !== undefined) {
    writeFileSync(path.join(dir, file), config);
  }
  return hasReactCompiler("next" in devDependencies, dir);
}

describe("hasReactCompiler", () => {
  it("ignores a leftover Next.js config in Vite projects", async () => {
    expect(
      await detect(
        "export default { reactCompiler: true };",
        "next.config.mjs",
        {
          vite: "7",
        },
      ),
    ).toBe(false);
    expect(
      await detect(
        "export default { reactCompiler: false };",
        "next.config.mjs",
        {
          vite: "7",
          "babel-plugin-react-compiler": "1",
        },
      ),
    ).toBe(true);
  });

  it("respects an explicit opt-out even when the compiler is installed", async () => {
    expect(
      await detect(
        "export default { reactCompiler: false };",
        "next.config.ts",
        { next: "16", "babel-plugin-react-compiler": "1" },
      ),
    ).toBe(false);
    expect(
      await detect(
        "module.exports = { experimental: { reactCompiler: false } };",
        "next.config.js",
        { next: "15", "react-compiler-runtime": "1" },
      ),
    ).toBe(false);
  });

  it("detects the compiler package without a Next.js setting", async () => {
    expect(
      await detect(undefined, undefined, {
        "babel-plugin-react-compiler": "1",
      }),
    ).toBe(true);
    expect(
      await detect("export default {};", "next.config.ts", {
        next: "16",
        "react-compiler-runtime": "1",
      }),
    ).toBe(true);
  });

  it("detects enabled compiler", async () => {
    expect(await detect("export default { reactCompiler: true };")).toBe(true);
    expect(
      await detect(
        "export default { reactCompiler: { compilationMode: 'annotation' } };",
      ),
    ).toBe(true);
    expect(
      await detect(
        "module.exports = { experimental: { reactCompiler: true } };",
        "next.config.js",
      ),
    ).toBe(true);
    expect(
      await detect(
        "export default async () => ({ reactCompiler: true });",
        "next.config.mjs",
      ),
    ).toBe(true);
  });

  it("ignores disabled, commented, broken or missing config", async () => {
    expect(await detect("export default { reactCompiler: false };")).toBe(
      false,
    );
    expect(await detect("// reactCompiler: true\nexport default {};")).toBe(
      false,
    );
    expect(await detect("throw new Error('boom');")).toBe(false);
    expect(await detect()).toBe(false);
  });
});
