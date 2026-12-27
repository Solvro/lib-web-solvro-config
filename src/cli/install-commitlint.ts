import { writeFile } from "node:fs/promises";
import path from "node:path";

import { projectRoot } from "../utils/git-root";
import { PackageJson } from "../utils/package-json";
import { commitlint } from "./templates/commitlint";

const root = projectRoot();

const packageJson = new PackageJson();

// with an older commitlint, config-conventional 21.3.0 rejects every commit
export const COMMITLINT_VERSION = "^21.3.0";

export const installCommitLint = async () => {
  await packageJson.install("@commitlint/cli", {
    version: COMMITLINT_VERSION,
    dev: true,
  });

  await writeFile(
    path.join(root, ".husky/commit-msg"),
    `${packageJson.manager.localExecute} commitlint --edit "$1"\n`,
  );

  await writeFile(path.join(root, ".commitlintrc.js"), commitlint());
};
