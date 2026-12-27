import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, onTestFinished } from "vitest";

it.each([
  { installed: "15.4.10", hasTypegen: false },
  { installed: "15.5.0", hasTypegen: true },
  // listed in package.json only, as in a fresh clone
  { installed: undefined, hasTypegen: true },
])(
  "generates Next.js types in CI unless Next.js is too old ($installed)",
  ({ installed, hasTypegen }) => {
    const cwd = fs.mkdtempSync(path.join(tmpdir(), "solvro-typegen-"));
    onTestFinished(() => fs.rmSync(cwd, { recursive: true }));
    const write = (file: string, content: string) => {
      fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
      fs.writeFileSync(path.join(cwd, file), content, { mode: 0o755 });
    };
    write(
      "package.json",
      JSON.stringify({
        dependencies: { next: "^15.4.0", react: "^19.0.0" },
        devDependencies: { "@solvro/config": "file:../config.tgz" },
      }),
    );
    write("package-lock.json", "");
    if (installed !== undefined) {
      write(
        "node_modules/next/package.json",
        JSON.stringify({ version: installed }),
      );
    }
    // Keep the CLI from installing anything.
    write("npm", "#!/bin/sh\n");

    const result = spawnSync(
      process.execPath,
      [path.resolve("dist/cli/index.js"), "--gh-action", "--force"],
      {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${cwd}${path.delimiter}${process.env.PATH}`,
          npm_config_user_agent: "npm/10.0.0",
        },
      },
    );
    expect(result.status, result.stdout + result.stderr).toBe(0);

    const read = (file: string) =>
      fs.readFileSync(path.join(cwd, file), "utf8");
    const { scripts } = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
    };
    expect(scripts["types:generate"]).toBe(
      hasTypegen ? "next typegen" : undefined,
    );
    const steps = read(".github/workflows/ci.yml").matchAll(/npm run (\S+)/g);
    expect(Array.from(steps, ([, script]) => script)).toEqual([
      "format:check",
      ...(hasTypegen ? ["types:generate"] : []),
      "lint",
      "types:check",
      "build",
    ]);
  },
);
