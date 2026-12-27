import * as p from "@clack/prompts";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import path from "node:path";

import { gitRoot, projectRoot } from "../utils/git-root";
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
  const manager = packageJson.manager;
  const nodeVersion = process.versions.node;

  // Get pnpm version dynamically when using pnpm
  const pnpmVersion =
    manager.name === "pnpm" ? await packageJson.getPnpmVersion() : undefined;

  const isWithCommitlint = await packageJson.hasPackage("@commitlint/cli");

  switch (type) {
    case "adonis": {
      if (!existsSync(path.join(projectDirectory, ".env.example"))) {
        p.cancel(
          "Nie znaleziono pliku .env.example. Upewnij się, że jesteś w katalogu projektu Adonisa.",
        );
        process.exit(1);
      }

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, "ci.yml"),
        adonisCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          manager,
          pnpmVersion,
        }),
      );

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, "db.yml"),
        adonisMigrationsCi({ nodeVersion, manager, pnpmVersion }),
      );
      break;
    }
    case "react": {
      const isUsingNextJs = await packageJson.isNextJs();
      // `next typegen` was added in Next.js 15.5, older versions fail on it
      const hasNextTypegen =
        isUsingNextJs && !(await packageJson.doesSatisfy("next", "<15.5.0"));

      await fs.writeFile(
        path.join(ghWorkflowsDirectory, "ci.yml"),
        reactCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          withTypegen: hasNextTypegen,
          usingNextJs: isUsingNextJs,
          manager,
          pnpmVersion,
        }),
      );

      if (hasNextTypegen) {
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
        path.join(ghWorkflowsDirectory, "ci.yml"),
        nestjsCi({
          nodeVersion,
          withCommitlint: isWithCommitlint,
          manager,
          pnpmVersion,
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
      dependabot(),
    );
  }

  await packageJson.addScriptIfNotExists("format", "prettier --write .");
  await packageJson.addScriptIfNotExists("format:check", "prettier --check .");
  await packageJson.addScript("lint", "eslint . --max-warnings=0");
  await packageJson.addScriptIfNotExists("types:check", "tsc --noEmit");

  p.log.step("Dodano konfigurację CI i skrypty.");
};
