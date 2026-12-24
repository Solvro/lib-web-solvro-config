import * as p from "@clack/prompts";
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import c from "picocolors";

import { $$ } from "../utils/$$";
import { gitRoot, projectPath, projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";

const packageJson = new PackageJson();

/** Where the repository keeps hooks which are not the own hooks of an app in a subdirectory. */
const findRepositoryHooks = (project: string) => {
  if (project === "") {
    return null;
  }
  // --local: the user's own global hooks are not the hooks of the repository,
  // --includes: but those from a file included in its config are
  // --default: an unset value is not an error
  const hooksPath = execSync(
    "git config --local --includes --default= --get core.hooksPath",
    { cwd: gitRoot() },
  )
    .toString()
    .trim();
  if (hooksPath !== "") {
    const directory = hooksPath.replace(/\/_$/, "");
    return path.resolve(gitRoot(), directory) ===
      path.join(projectRoot(), ".husky")
      ? null
      : directory;
  }
  // not in `core.hooksPath` yet in a fresh clone
  return existsSync(path.join(gitRoot(), ".husky")) ? ".husky" : null;
};

export const installHusky = async () => {
  const project = projectPath();
  // husky only works in the directory with `.git`
  const husky =
    project === ""
      ? "husky"
      : `cd ${project.replaceAll(/[^/]+/g, "..")} && husky ${project}/.husky`;
  const prepareScript = `${husky} || true`;

  // `core.hooksPath` is one setting for the whole repository, changing it would switch those hooks off
  const repositoryHooks = findRepositoryHooks(project);
  if (repositoryHooks !== null) {
    p.log.warning(
      `Repozytorium ma już hooki Git w ${c.cyan(repositoryHooks)}, więc zostają bez zmian. Dopilnuj, żeby uruchamiały lint-staged i commitlint także dla aplikacji w ${c.cyan(project)}.`,
    );
    // written by an earlier run, the final install would run it and switch them off
    await packageJson.load();
    if (packageJson.json?.scripts?.prepare === prepareScript) {
      delete packageJson.json.scripts.prepare;
      await packageJson.save();
      p.log.step("Usunięto skrypt prepare, który by je wyłączał.");
    }
    return;
  }

  await packageJson.install("husky", { version: "^9", dev: true });
  if (project !== "") {
    // left by an earlier run or by `husky init`, neither works in a subdirectory
    for (const stale of ["husky || true", "husky"]) {
      await packageJson.updateScriptIfExists("prepare", prepareScript, stale);
    }
  }
  await packageJson.addScriptIfNotExists("prepare", prepareScript);

  const prepare = packageJson.json?.scripts?.prepare;
  if (
    prepare != null &&
    !(project === "" ? /\bhusky\b/.test(prepare) : prepare.includes(husky))
  ) {
    p.log.warning(
      `Dodaj ${project === "" ? husky : c.cyan(husky)} do skryptu prepare w package.json, aby po sklonowaniu repozytorium instalacja zależności aktywowała hooki Git.`,
    );
  }

  await mkdir(path.join(projectRoot(), ".husky"), { recursive: true });
  // `husky init` overwrites prepare and creates an unrelated pre-commit hook.
  await (project === ""
    ? packageJson.localExecute("husky")
    : $$("husky", [`${project}/.husky`], {
        cwd: gitRoot(),
        preferLocal: true,
        localDir: projectRoot(),
      }));
};

/** Writes a Git hook of the project, unless the repository keeps its hooks elsewhere. */
export const writeHook = async (name: string, command: string) => {
  const project = projectPath();
  if (findRepositoryHooks(project) !== null) {
    return;
  }
  // git runs hooks in the root of the repository
  const cd = project === "" ? "" : `cd ${project}\n`;
  await writeFile(
    path.join(projectRoot(), ".husky", name),
    `${cd}${packageJson.manager.localExecute} ${command}\n`,
  );
};
