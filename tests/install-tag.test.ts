import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";

import { getSolvroConfigInstallTag } from "../src/cli/get-solvro-config-install-tag";
import { PACKAGE_MANAGER_CONFIGS } from "../src/constants";

describe("getSolvroConfigInstallTag", () => {
  it("uses the beta dist-tag for beta CLI versions", () => {
    expect(getSolvroConfigInstallTag("3.0.0-beta.8")).toBe("beta");
  });

  it("uses the latest dist-tag for stable CLI versions", () => {
    expect(getSolvroConfigInstallTag("3.0.0")).toBe("latest");
  });

  it("uses the latest dist-tag for non-beta prereleases", () => {
    expect(getSolvroConfigInstallTag("3.0.0-alpha.1")).toBe("latest");
  });
});

it.each(Object.values(PACKAGE_MANAGER_CONFIGS))(
  "keeps the beta channel in $name hints and updates",
  ({ name, lockfile, downloadExecute }) => {
    const cwd = fs.mkdtempSync(path.join(tmpdir(), "solvro-tag-"));
    onTestFinished(() => fs.rmSync(cwd, { recursive: true }));
    const cli = path.join(cwd, "cli/dist/cli/index.js");
    fs.cpSync("dist/cli", path.dirname(cli), { recursive: true });
    fs.symlinkSync(
      path.resolve("node_modules"),
      path.join(cwd, "cli/node_modules"),
      "dir",
    );
    fs.writeFileSync(
      path.join(cwd, "cli/package.json"),
      JSON.stringify({ type: "module", version: "4.1.0-beta.1" }),
    );
    const manifest = path.join(cwd, "package.json");
    const project = {
      packageManager: `${name}@10.0.0`,
      devDependencies: { "@solvro/config": "^3.0.0" },
    };
    fs.writeFileSync(manifest, JSON.stringify(project));
    // Record package manager commands without accessing the registry.
    fs.writeFileSync(
      path.join(cwd, name),
      '#!/bin/sh\necho "$@" >> commands\n',
      { mode: 0o755 },
    );
    const run = (manager: string) =>
      spawnSync(process.execPath, [cli, "--eslint", "--force"], {
        cwd,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${cwd}${path.delimiter}${process.env.PATH}`,
          npm_config_offline: "true",
          npm_config_user_agent: `${manager}/10.0.0`,
        },
      });

    for (const manager of ["npm", "pnpm", "yarn"]) {
      const hint = run(manager);
      expect(hint.status).toBe(1);
      expect(hint.stdout + hint.stderr).toContain(
        `${downloadExecute} @solvro/config@beta`,
      );
    }

    fs.writeFileSync(path.join(cwd, lockfile), "");
    const commands = path.join(cwd, "commands");
    const update = run(name);
    expect(update.status, update.stdout + update.stderr).toBe(0);
    expect(fs.readFileSync(commands, "utf8")).toContain(
      "-D @solvro/config@beta",
    );

    project.devDependencies["@solvro/config"] = "file:../config.tgz";
    fs.writeFileSync(manifest, JSON.stringify(project));
    fs.writeFileSync(commands, "");
    const local = run(name);
    expect(local.status, local.stdout + local.stderr).toBe(0);
    expect(fs.readFileSync(commands, "utf8")).not.toContain("@solvro/config");
  },
);
