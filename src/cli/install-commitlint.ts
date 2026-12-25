import { writeFile } from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";
import { writeHook } from "./install-husky";
import { commitlint } from "./templates/commitlint";

const root = projectRoot();

const packageJson = new PackageJson();

export const installCommitLint = async () => {
  await packageJson.install("@commitlint/cli", { version: "^21", dev: true });

  await writeHook("commit-msg", 'commitlint --edit "$1"');

  await writeFile(path.join(root, ".commitlintrc.js"), commitlint());
};
