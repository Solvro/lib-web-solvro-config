import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as semver from "semver";
import { expect, it, onTestFinished } from "vitest";

import { COMMITLINT_VERSION } from "../src/cli/install-commitlint";

it("requires a commitlint at least as new as config-conventional", () => {
  const { dependencies } = JSON.parse(
    fs.readFileSync("package.json", "utf8"),
  ) as { dependencies: Record<string, string> };
  const configRange = dependencies["@commitlint/config-conventional"];
  expect(
    semver.gte(
      semver.minVersion(COMMITLINT_VERSION)!,
      semver.minVersion(configRange)!,
    ),
    `raise COMMITLINT_VERSION in src/cli/install-commitlint.ts to ${configRange} or newer`,
  ).toBe(true);
});

it.each([
  { installed: "21.0.1", isUpdated: true },
  { installed: "21.3.0", isUpdated: false },
])(
  "updates an old commitlint also when it is not selected ($installed)",
  ({ installed, isUpdated }) => {
    const cwd = fs.mkdtempSync(path.join(tmpdir(), "solvro-commitlint-"));
    onTestFinished(() => fs.rmSync(cwd, { recursive: true }));
    const write = (file: string, content: string) => {
      fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
      fs.writeFileSync(path.join(cwd, file), content, { mode: 0o755 });
    };
    write(
      "package.json",
      JSON.stringify({
        dependencies: { react: "^19.0.0" },
        devDependencies: {
          "@commitlint/cli": "^21.0.0",
          "@solvro/config": "file:../config.tgz",
        },
      }),
    );
    write("package-lock.json", "");
    write(
      "node_modules/@commitlint/cli/package.json",
      JSON.stringify({ version: installed }),
    );
    // Record the commands instead of installing anything.
    write("npm", `#!/bin/sh\necho "$*" >> commands\n`);

    const result = spawnSync(
      process.execPath,
      [path.resolve("dist/cli/index.js"), "--gh-action", "--force"],
      {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${cwd}${path.delimiter}${process.env.PATH}`,
          npm_config_user_agent: "npm/11.0.0",
        },
      },
    );

    expect(result.status, result.stdout + result.stderr).toBe(0);
    const commands = fs.readFileSync(path.join(cwd, "commands"), "utf8");
    expect(commands.includes("@commitlint/cli")).toBe(isUpdated);
  },
);
