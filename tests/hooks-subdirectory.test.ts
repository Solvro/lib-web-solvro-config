import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, onTestFinished } from "vitest";

import { PACKAGE_MANAGER_CONFIGS } from "../src/constants";

// installs do nothing, `npx` and `pnpm exec` run the tool of the current directory
const STUBS = {
  npm: "",
  npx: 'exec "node_modules/.bin/$@"',
  pnpm: '[ "$1" != exec ] || { shift; exec "node_modules/.bin/$@"; }',
};

it.each(Object.values(PACKAGE_MANAGER_CONFIGS))(
  "runs the hooks of an app in a subdirectory and keeps existing hooks with $name",
  ({ name, lockfile }) => {
    const home = fs.realpathSync(
      fs.mkdtempSync(path.join(tmpdir(), "solvro-hooks-")),
    );
    onTestFinished(() => fs.rmSync(home, { recursive: true }));
    const repo = path.join(home, "repo");
    const write = (file: string, content: string, mode?: number) => {
      fs.mkdirSync(path.dirname(path.join(home, file)), { recursive: true });
      fs.writeFileSync(path.join(home, file), content, { mode });
    };
    const read = (file: string) =>
      fs.readFileSync(path.join(home, file), "utf8");

    // not process.env, so that neither the developer's git config
    // nor the GIT_* variables of a running git hook leak in
    const env = {
      HOME: home,
      GIT_CONFIG_NOSYSTEM: "1",
      PATH: [
        path.join(home, "bin"),
        path.dirname(process.execPath),
        process.env.PATH,
      ].join(path.delimiter),
      npm_config_user_agent: `${name}/11.0.0`,
      npm_config_offline: "true",
    };
    const run = (directory: string, command: string, ...args: string[]) => {
      const cwd = path.join(repo, directory);
      const result = spawnSync(command, args, { cwd, env, encoding: "utf8" });
      return { status: result.status, output: result.stdout + result.stderr };
    };
    const git = (...args: string[]) => run("", "git", ...args);
    const hooksPath = () => git("config", "core.hooksPath").output.trim();
    const cli = (app: string) => {
      const { status, output } = run(
        app,
        process.execPath,
        path.resolve("dist/cli/index.js"),
        "--prettier",
        "--commitlint",
        "--force",
      );
      expect(status, output).toBe(0);
      return output;
    };
    const writeManifest = (app: string, prepare: string) => {
      write(
        `repo/${app}/package.json`,
        // listed but not installed, as in a fresh clone
        JSON.stringify({
          scripts: { prepare },
          devDependencies: { husky: "^9.1.7" },
        }),
      );
    };
    const readPrepare = (app: string) =>
      (
        JSON.parse(read(`repo/${app}/package.json`)) as {
          scripts: { prepare?: string };
        }
      ).scripts.prepare;
    const ownPrepare = "cd .. && husky frontend/.husky || true";

    // core.hooksPath here stands for the user's own global hooks
    write(
      ".gitconfig",
      "[user]\nname = Test\nemail = test@example.com\n[core]\nhooksPath = my-hooks\n",
    );
    for (const [tool, script] of Object.entries(STUBS)) {
      write(
        `bin/${tool}`,
        `#!/bin/sh\necho "$@" >> "$HOME/commands"\n${script}\n`,
        0o755,
      );
    }
    write("repo/.gitignore", "node_modules/\n");
    // `prepare: husky` is what `husky init` leaves behind
    writeManifest("frontend", "husky");
    writeManifest("admin", "echo admin");
    for (const app of ["frontend", "admin"]) {
      write(`repo/${app}/${lockfile}`, "");
      // the real tools and this package, as if they were installed; not all of
      // node_modules/.bin, which has an npm that would win over the stub
      const modules = path.join(repo, app, "node_modules");
      fs.mkdirSync(path.join(modules, ".bin"), { recursive: true });
      for (const tool of ["husky", "lint-staged", "commitlint", "prettier"]) {
        fs.symlinkSync(
          path.resolve("node_modules/.bin", tool),
          path.join(modules, ".bin", tool),
        );
      }
      fs.mkdirSync(path.join(modules, "@solvro"));
      fs.symlinkSync(path.resolve("."), path.join(modules, "@solvro/config"));
    }
    git("init", "--quiet");
    git("add", ".");
    git("commit", "--quiet", "--message", "chore: init");

    cli("frontend");
    expect(read("commands")).toContain("-D husky@^9");
    expect(readPrepare("frontend")).toBe(ownPrepare);
    expect(hooksPath()).toBe("frontend/.husky/_");

    write("repo/frontend/example.json", '{"ok":true}');
    git("add", ".");
    const rejected = git("commit", "--message", "invalid message");
    expect(rejected.status, rejected.output).not.toBe(0);
    expect(rejected.output).toContain("type may not be empty");
    const accepted = git("commit", "--message", "chore: test");
    expect(accepted.status, accepted.output).toBe(0);
    expect(git("show", "HEAD:frontend/example.json").output).toBe(
      '{ "ok": true }\n',
    );

    // own hooks stay own next to hooks in the root and as an absolute path
    write("repo/.husky/pre-commit", "true\n");
    git("config", "core.hooksPath", path.join(repo, "frontend/.husky"));
    writeManifest("frontend", "husky install");
    const rerun = cli("frontend");
    expect(rerun).not.toContain("zostają bez zmian");
    expect(rerun).toContain("do skryptu prepare");
    expect(hooksPath()).toBe("frontend/.husky/_");

    // a second app, to which the hooks of the first are someone else's
    write("commands", "");
    expect(cli("admin")).toContain("zostają bez zmian");
    expect(read("commands")).not.toContain("husky");
    expect(readPrepare("admin")).toBe("echo admin");
    expect(fs.existsSync(path.join(repo, "admin/.husky"))).toBe(false);
    expect(hooksPath()).toBe("frontend/.husky/_");

    // a fresh clone, with hooks in the root and the prepare of an earlier run
    git("config", "--unset", "core.hooksPath");
    writeManifest("frontend", ownPrepare);
    const clone = cli("frontend");
    expect(clone).toContain("zostają bez zmian");
    expect(clone).toContain("Usunięto skrypt prepare");
    expect(readPrepare("frontend")).toBeUndefined();
    expect(hooksPath()).toBe("my-hooks");

    write("repo/.git/hooks-config", "[core]\nhooksPath = .githooks\n");
    git("config", "include.path", "hooks-config");
    expect(cli("admin")).toContain("w .githooks,");
    expect(hooksPath()).toBe(".githooks");
  },
);
