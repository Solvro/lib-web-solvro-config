import assert from "node:assert";

import { PackageJson } from "../utils/package-json";
import { writeHook } from "./install-husky";

const packageJson = new PackageJson();

export const installLintStaged = async () => {
  await packageJson.install("lint-staged", { dev: true });
  await packageJson.load();

  assert.ok(packageJson.json !== null);

  await writeHook("pre-commit", "lint-staged");

  packageJson.json["lint-staged"] = {
    "*": "prettier -w --ignore-unknown",
  };

  await packageJson.save();
};
