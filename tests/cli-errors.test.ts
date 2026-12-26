import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";

import { PACKAGE_MANAGER_CONFIGS } from "../src/constants";
import type { PackageManagerConfig } from "../src/constants";

/**
 * Runs the built CLI with flags in `<tmp>/app`, with the package manager replaced by a
 * stub which records its arguments and then runs the `stub` shell script.
 */
function runCli(
  { name, lockfile }: PackageManagerConfig,
  flag: string,
  { manifest = {}, files = {} as Record<string, string>, stub = "" },
) {
  // # in the path, which is where resolving from a plain path instead of a URL goes wrong
  const root = fs.mkdtempSync(path.join(tmpdir(), "solvro-cli#-"));
  onTestFinished(() => fs.rmSync(root, { recursive: true }));
  const cwd = path.join(root, "app");
  for (const [file, content] of Object.entries({
    [`app/${lockfile}`]: "",
    "app/package.json": JSON.stringify(manifest),
    [`bin/${name}`]: `#!/bin/sh\necho "$@" >> ../commands\n${stub}`,
    ...files,
  })) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content, { mode: 0o755 });
  }

  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [path.resolve("dist/cli/index.js"), flag, "--force"],
    {
      cwd,
      encoding: "utf8",
      env: {
        PATH: `${path.join(root, "bin")}:/usr/bin:/bin`,
        npm_config_user_agent: `${name}/11.0.0`,
      },
    },
  );
  const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

  return {
    status,
    output: stdout + stderr,
    commands: () => read("commands"),
    manifest: () =>
      JSON.parse(read("app/package.json")) as {
        scripts?: Record<string, string>;
      },
  };
}

const installed = (directory: string, version: string) => ({
  [`${directory}node_modules/eslint/package.json`]: JSON.stringify({
    name: "eslint",
    version,
  }),
});

const react = { react: "^19.0.0" };
const nest = { "@nestjs/core": "^11.0.0" };
const DEFAULT_NEST_FORMAT = 'prettier --write "src/**/*.ts" "test/**/*.ts"';
const FORMAT_WARNING = "Aktualizacja skryptu format";

describe.each(Object.values(PACKAGE_MANAGER_CONFIGS))(
  "CLI with $name",
  (pm) => {
    const eslintProject = (range: string) => ({
      dependencies: react,
      devDependencies: { eslint: range },
    });

    it.each([
      ["nothing is installed", {}, true],
      [
        "the parent directory has an older ESLint",
        { ...installed("", "9.39.0"), ...installed("app/", "10.9.1") },
        false,
      ],
    ])("accepts a supported ESLint when %s", (_, files, isInstalling) => {
      const run = runCli(pm, "--eslint", {
        manifest: eslintProject("^10.9.0"),
        files,
      });

      expect(run.status, run.output).toBe(0);
      expect(run.commands().includes("-D eslint@^10")).toBe(isInstalling);
    });

    it.each([
      ["^9.0.0", {}, "^9.0.0"],
      [">=9", {}, ">=9"],
      ["^10.9.0", installed("app/", "9.39.0"), "9.39.0"],
    ])("rejects ESLint listed as %s (%#)", (range, files, named) => {
      const run = runCli(pm, "--eslint", {
        manifest: eslintProject(range),
        files,
      });

      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain(named);
    });

    it.each([
      ["NestJS", nest, undefined, "prettier --write .", false],
      ["NestJS", nest, "prettier --write .", "prettier --write .", false],
      ["NestJS", nest, DEFAULT_NEST_FORMAT, "prettier --write .", false],
      ["NestJS", nest, "prettier --write src", "prettier --write src", true],
      ["React", react, undefined, "prettier --write .", false],
      ["React", react, "prettier --write .", "prettier --write .", false],
      ["React", react, DEFAULT_NEST_FORMAT, DEFAULT_NEST_FORMAT, false],
      ["React", react, "prettier --write src", "prettier --write src", false],
    ])(
      "handles the format script of a %s project (%#)",
      (_, dependencies, format, expected, isWarned) => {
        const run = runCli(pm, "--gh-action", {
          manifest: { dependencies, scripts: { format } },
        });

        expect(run.status, run.output).toBe(0);
        expect(run.manifest().scripts?.format).toBe(expected);
        expect(run.output.includes(FORMAT_WARNING), run.output).toBe(isWarned);
      },
    );

    it("shows why a command failed", () => {
      const run = runCli(pm, "--eslint", {
        manifest: { dependencies: react },
        // long enough to be cut off if the CLI exits before its output is written
        stub: 'echo from-stdout; seq 30000; echo "reason: https://user:s3cret@example.com" >&2\nexit 7',
      });

      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain(`${pm.installPackage} -D`);
      expect(run.output).toContain("exit code 7");
      expect(run.output).toMatch(
        /from-stdout[\s\S]*reason: https:\/\/\*\*\*@example\.com/,
      );
      expect(run.output).not.toContain("s3cret");
    });

    it("shows any other error", () => {
      const run = runCli(pm, "--gh-action", {
        manifest: { dependencies: react },
        // a file where the CLI expects a directory
        files: { "app/.github": "" },
      });

      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain("ENOTDIR");
    });
  },
);
