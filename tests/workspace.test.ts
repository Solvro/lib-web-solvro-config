import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { describe, expect, it, onTestFinished } from "vitest";

import { PACKAGE_MANAGER_CONFIGS } from "../src/constants";
import type { PackageManagerConfig } from "../src/constants";

/** A git repository with a React app in apps/web and a stub package manager. */
function createRepository({ name }: PackageManagerConfig) {
  const parent = fs.mkdtempSync(path.join(tmpdir(), "solvro-workspace-"));
  onTestFinished(() => fs.rmSync(parent, { recursive: true }));
  const root = path.join(parent, "repo");
  const app = path.join(root, "apps/web");
  fs.mkdirSync(app, { recursive: true });
  execFileSync("git", ["init", "--quiet"], { cwd: root });
  fs.writeFileSync(
    path.join(app, "package.json"),
    JSON.stringify({ type: "module", dependencies: { react: "^19.0.0" } }),
  );
  // Record the directory of each command.
  const commands = path.join(parent, "commands");
  fs.writeFileSync(
    path.join(parent, name),
    `#!/bin/sh\necho "$PWD: $*" >> "${commands}"\n`,
    { mode: 0o755 },
  );

  const run = () =>
    spawnSync(
      process.execPath,
      [path.resolve("dist/cli/index.js"), "--gh-action", "--force"],
      {
        cwd: app,
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${parent}${path.delimiter}${process.env.PATH}`,
          npm_config_user_agent: `${name}/11.0.0`,
        },
      },
    );

  return { parent, root, app, commands, run };
}

describe.each(Object.values(PACKAGE_MANAGER_CONFIGS))(
  "an app in a $name workspace",
  (manager) => {
    it("is accepted and installed cleanly from the repository root", () => {
      const { root, app, commands, run } = createRepository(manager);
      fs.writeFileSync(path.join(root, manager.lockfile), "");
      // a closer file of the same package manager is no conflict
      const ownFile = {
        npm: "npm-shrinkwrap.json",
        pnpm: "pnpm-workspace.yaml",
      };
      fs.writeFileSync(path.join(app, ownFile[manager.name]), "");

      const result = run();

      expect(result.status, result.stdout + result.stderr).toBe(0);
      const cleanInstall = manager.cleanInstall.slice(manager.name.length);
      expect(fs.readFileSync(commands, "utf8")).toContain(
        `${fs.realpathSync(root)}:${cleanInstall}\n`,
      );
    });

    it("is rejected without a lockfile inside the repository", () => {
      const { parent, run } = createRepository(manager);
      expect(run().stdout).toContain(manager.lockfile);

      fs.writeFileSync(path.join(parent, manager.lockfile), "");
      const result = run();

      expect(result.status).toBe(1);
      expect(result.stdout).toContain(manager.lockfile);
    });

    it("is rejected when another package manager's lockfile is closer", () => {
      const { root, app, run } = createRepository(manager);
      fs.writeFileSync(path.join(root, manager.lockfile), "");
      const other = manager.name === "npm" ? "pnpm" : "npm";

      for (const [detected, lockfile] of [
        [other, PACKAGE_MANAGER_CONFIGS[other].lockfile],
        ["yarn", "yarn.lock"],
      ]) {
        fs.writeFileSync(path.join(app, lockfile), "");
        const result = run();
        fs.rmSync(path.join(app, lockfile));

        expect(result.status).toBe(1);
        expect(stripVTControlCharacters(result.stdout)).toContain(
          `wykryto menedżer pakietów ${detected}`,
        );
      }
    });
  },
);

it("does not print git errors for a project without a repository", () => {
  const { root, app, run } = createRepository(PACKAGE_MANAGER_CONFIGS.npm);
  fs.rmSync(path.join(root, ".git"), { recursive: true });
  fs.writeFileSync(path.join(app, "package-lock.json"), "");

  const result = run();

  expect(result.status, result.stdout + result.stderr).toBe(0);
  expect(result.stderr).not.toContain("fatal:");
});

// pnpm/action-setup reads packageManager only from the root package.json and
// rejects a version which differs from it
it.each([
  { pinnedIn: ".", expected: undefined },
  { pinnedIn: "apps/web", expected: "version: 10" },
])(
  "sets the pnpm version in CI when $pinnedIn/package.json pins it",
  ({ pinnedIn, expected }) => {
    const { root, run } = createRepository(PACKAGE_MANAGER_CONFIGS.pnpm);
    fs.writeFileSync(path.join(root, "pnpm-lock.yaml"), "");
    const manifest = path.join(root, pinnedIn, "package.json");
    const json = fs.existsSync(manifest)
      ? (JSON.parse(fs.readFileSync(manifest, "utf8")) as object)
      : {};
    fs.writeFileSync(
      manifest,
      JSON.stringify({ ...json, packageManager: "pnpm@10.33.0" }),
    );

    const result = run();

    expect(result.status, result.stdout + result.stderr).toBe(0);
    const workflows = path.join(root, ".github/workflows");
    const [file] = fs.readdirSync(workflows);
    const workflow = fs.readFileSync(path.join(workflows, file), "utf8");
    expect(/^ +(version: .*)$/m.exec(workflow)?.[1]).toBe(expected);
  },
);
