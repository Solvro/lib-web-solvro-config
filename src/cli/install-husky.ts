import { mkdir } from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";

const packageJson = new PackageJson();

export const installHusky = async () => {
  await packageJson.install("husky", { dev: true });
  await packageJson.addScriptIfNotExists("prepare", "husky || true");
  await mkdir(path.join(projectRoot(), ".husky"), { recursive: true });
  // `husky init` overwrites prepare and creates an unrelated pre-commit hook.
  await packageJson.localExecute("husky");
};
