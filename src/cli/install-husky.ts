import * as p from "@clack/prompts";
import { mkdir } from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";

const packageJson = new PackageJson();

export const installHusky = async () => {
  await packageJson.install("husky", { dev: true });
  await packageJson.addScriptIfNotExists("prepare", "husky || true");

  const prepare = packageJson.json?.scripts?.prepare;
  if (prepare != null && !/\bhusky\b/.test(prepare)) {
    p.log.warning(
      "Dodaj husky do skryptu prepare w package.json, aby po sklonowaniu repozytorium instalacja zależności aktywowała hooki Git.",
    );
  }

  await mkdir(path.join(projectRoot(), ".husky"), { recursive: true });
  // `husky init` overwrites prepare and creates an unrelated pre-commit hook.
  await packageJson.localExecute("husky");
};
