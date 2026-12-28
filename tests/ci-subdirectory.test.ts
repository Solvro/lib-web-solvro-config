import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";

import { PACKAGE_MANAGER_CONFIGS } from "../src/constants";

/** Creates a git repository with these files and a stub of the package manager. */
function createRepository(manager: string, files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(tmpdir(), "solvro-ci-"));
  onTestFinished(() => fs.rmSync(root, { recursive: true }));
  const bin = path.join(root, "bin");
  for (const [file, content] of Object.entries({
    [`bin/${manager}`]: "#!/bin/sh\n",
    ...files,
  })) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content, { mode: 0o755 });
  }
  spawnSync("git", ["init"], { cwd: root });

  return {
    run(app: string, ...commandArguments: string[]) {
      const { status, stdout, stderr } = spawnSync(
        process.execPath,
        commandArguments,
        {
          cwd: path.join(root, app),
          encoding: "utf8",
          env: {
            PATH: `${bin}:/usr/bin:/bin`,
            npm_config_user_agent: `${manager}/11.0.0`,
          },
        },
      );
      expect(status, stdout + stderr).toBe(0);
    },
    read: (file: string) =>
      fs.readFileSync(path.join(root, ".github", file), "utf8"),
    workflows: () =>
      fs.readdirSync(path.join(root, ".github/workflows")).toSorted(),
  };
}

const manifest = (dependency: string) =>
  JSON.stringify({ dependencies: { [dependency]: "*" } });

describe.each(Object.values(PACKAGE_MANAGER_CONFIGS))(
  "GitHub Actions of an app in a subdirectory with $name",
  ({ name, lockfile, cleanInstall }) => {
    it("keeps the workflows of apps of one repository apart", () => {
      const repository = createRepository(name, {
        "frontend/package.json": manifest("react"),
        [`frontend/${lockfile}`]: "",
        "apps/api/package.json": manifest("@adonisjs/core"),
        "apps/api/.env.example": "",
        [`apps/api/${lockfile}`]: "",
        "backend/package.json": manifest("@nestjs/core"),
        [`backend/${lockfile}`]: "",
      });
      for (const app of ["frontend", "apps/api", "backend"]) {
        repository.run(
          app,
          path.resolve("dist/cli/index.js"),
          "--gh-action",
          "--force",
        );
      }

      expect(repository.workflows()).toEqual([
        "ci-apps-api.yml",
        "ci-backend.yml",
        "ci-frontend.yml",
        "db-apps-api.yml",
      ]);
      for (const [file, app] of [
        ["ci-frontend.yml", "frontend"],
        ["ci-apps-api.yml", "apps/api"],
        ["db-apps-api.yml", "apps/api"],
        ["ci-backend.yml", "backend"],
      ]) {
        const workflow = repository.read(`workflows/${file}`);
        expect(workflow).toContain(`working-directory: "${app}"`);
        expect(workflow).toContain(`run: ${cleanInstall}\n`);
        expect(workflow).toContain(
          `cache-dependency-path: "${app}/${lockfile}"`,
        );
      }
      // written by the first run only
      expect(repository.read("dependabot.yml")).toContain(
        'directory: "/frontend"',
      );
    });

    it("keeps the plain workflow of an app in the repository root", () => {
      const repository = createRepository(name, {
        "package.json": manifest("react"),
        [lockfile]: "",
      });
      repository.run(
        ".",
        path.resolve("dist/cli/index.js"),
        "--gh-action",
        "--force",
      );

      expect(repository.workflows()).toEqual(["ci.yml"]);
      const workflow = repository.read("workflows/ci.yml");
      expect(workflow).toContain(`run: ${cleanInstall}\n`);
      expect(workflow).not.toContain("working-directory");
      expect(workflow).not.toContain("cache-dependency-path");
      expect(repository.read("dependabot.yml")).toContain('directory: "/"');
    });

    it("takes the lockfile of a workspace from the repository root", () => {
      const repository = createRepository(name, {
        [lockfile]: "",
        "apps/web/package.json": manifest("react"),
      });
      // the installer alone, without the checks which the CLI makes before it
      const installer = path.resolve("src/cli/install-ga.ts");
      repository.run(
        "apps/web",
        path.resolve("node_modules/tsx/dist/cli.mjs"),
        "--eval",
        `import(${JSON.stringify(installer)}).then((m) => m.installGithubActions())`,
      );

      const workflow = repository.read("workflows/ci-apps-web.yml");
      expect(workflow).toContain(`cache-dependency-path: "${lockfile}"`);
      // npm would leave out the dependencies of the root package.json
      const install =
        name === "npm"
          ? `${cleanInstall} --include-workspace-root`
          : cleanInstall;
      expect(workflow).toContain(`run: ${install}\n`);
      expect(repository.read("dependabot.yml")).toContain('directory: "/"');
    });
  },
);
