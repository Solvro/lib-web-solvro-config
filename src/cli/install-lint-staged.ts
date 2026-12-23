import assert from "node:assert";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";

const packageJson = new PackageJson();

export const installLintStaged = async () => {
  await packageJson.install("lint-staged", { dev: true });
  await packageJson.load();

  assert.ok(packageJson.json !== null);

  await writeFile(
    path.join(projectRoot(), ".husky/pre-commit"),
    `${packageJson.manager.localExecute} lint-staged\n`,
  );

  packageJson.json["lint-staged"] = {
    "*": "prettier -w --ignore-unknown",
  };

  await packageJson.save();
};
