import * as p from "@clack/prompts";
import { findUpSync } from "find-up-simple";
import assert from "node:assert";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import path from "node:path";

import { gitRoot, projectPath, projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";
import { adonisCi } from "./templates/adonis-ci";
import { adonisMigrationsCi } from "./templates/adonis-ci-migrations";
import { dependabot } from "./templates/dependabot";
import { nestjsCi } from "./templates/nestjs-ci";
import { reactCi } from "./templates/react-ci";

const packageJson = new PackageJson();

export const installGithubActions = async () => {
  const gitDirectory = gitRoot();
  const projectDirectory = projectRoot();
  await packageJson.load();

  const ghWorkflowsDirectory = path.join(gitDirectory, ".github/workflows");
  await fs.mkdir(ghWorkflowsDirectory, { recursive: true });

  const type = await packageJson.getProjectType();
  // in a workspace the lockfile is above the project
  const lockfile = findUpSync(packageJson.manager.lockfile, {
    cwd: projectDirectory,
  });
  assert.ok(lockfile !== undefined);
  // npm ci started in a workspace skips the dependencies of the root package.json
  const manager =
    packageJson.manager.name === "npm" &&
    path.dirname(lockfile) !== projectDirectory
      ? {
          ...packageJson.manager,
          cleanInstall: "npm ci --include-workspace-root",
        }
      : packageJson.manager;
  const nodeVersion = process.versions.node;

  // Get pnpm version dynamically when using pnpm
  const pnpmVersion =
    manager.name === "pnpm" ? await packageJson.getPnpmVersion() : undefined;

  const isWithCommitlint = await packageJson.hasPackage("@commitlint/cli");

  const directory = projectPath();
  // two apps of one repository need two workflows
  const fileSuffix = directory && `-${directory.replaceAll("/", "-")}`;

  const lockfilePath = path
    .relative(gitDirectory, lockfile)
    .replaceAll(path.sep, "/");
  // setup-node looks for the lockfile in the repository root unless told otherwise
  const cacheDependencyPath = directory === "" ? undefined : lockfilePath;
  const dependabotDirectory = path.posix.join(
    "/",
    path.posix.dirname(lockfilePath),
  );

  switch (type) {
    case "adonis": {
      if (!existsSync(path.join(projectDirectory, ".env.example"))) {
        p.cancel(
          "Nie znaleziono pliku .env.example. Upewnij się, że jesteś w katalogu projektu Adonisa.",
        );
        process.exit(1);
      }

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, `ci${fileSuffix}.yml`),
        adonisCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          manager,
          pnpmVersion,
          directory,
          cacheDependencyPath,
        }),
      );

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, `db${fileSuffix}.yml`),
        adonisMigrationsCi({
          nodeVersion,
          manager,
          pnpmVersion,
          directory,
          cacheDependencyPath,
        }),
      );
      break;
    }
    case "react": {
      const isUsingNextJs = await packageJson.isNextJs();

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, `ci${fileSuffix}.yml`),
        reactCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          usingNextJs: isUsingNextJs,
          manager,
          pnpmVersion,
          directory,
          cacheDependencyPath,
        }),
      );

      if (isUsingNextJs) {
        await packageJson.addScriptIfNotExists(
          "types:generate",
          "next typegen",
        );
      }
      // https://github.com/Solvro/lib-web-solvro-config/issues/431
      const isFormatScriptUpdated = await packageJson.updateScriptIfExists(
        "format",
        "prettier --write .",
        'prettier --write "src/**/*.ts" "test/**/*.ts"',
      );
      if (!isFormatScriptUpdated) {
        p.log.warning(
          "Aktualizacja skryptu format została pominięta, ponieważ został on zmieniony lub nie istnieje. Ręcznie zaktualizuj skrypt format w package.json, aby formatował wszystkie pliki projektu, a nie tylko te w katalogach src i test.",
        );
      }
      break;
    }
    case "nestjs": {
      await fs.writeFile(
        path.join(ghWorkflowsDirectory, `ci${fileSuffix}.yml`),
        nestjsCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          manager,
          pnpmVersion,
          directory,
          cacheDependencyPath,
        }),
      );
      // https://github.com/Solvro/lib-web-solvro-config/issues/431
      const isFormatScriptUpdated = await packageJson.updateScriptIfExists(
        "format",
        "prettier --write .",
        'prettier --write "src/**/*.ts" "test/**/*.ts"',
      );
      if (!isFormatScriptUpdated) {
        p.log.warning(
          "Aktualizacja skryptu format została pominięta, ponieważ został on zmieniony lub nie istnieje. Ręcznie zaktualizuj skrypt format w package.json, aby formatował wszystkie pliki projektu, a nie tylko te w katalogach src i test.",
        );
      }
      break;
    }
    case "node": {
      // No GitHub Actions setup for plain Node.js projects
      break;
    }
  }

  if (!existsSync(path.join(gitDirectory, ".github/dependabot.yml"))) {
    await fs.writeFile(
      path.join(gitDirectory, ".github/dependabot.yml"),
      dependabot(dependabotDirectory),
    );
  }

  await packageJson.addScriptIfNotExists("format", "prettier --write .");
  await packageJson.addScriptIfNotExists("format:check", "prettier --check .");
  await packageJson.addScript("lint", "eslint . --max-warnings=0");
  await packageJson.addScriptIfNotExists("types:check", "tsc --noEmit");

  p.log.step("Dodano konfigurację CI i skrypty.");
};
