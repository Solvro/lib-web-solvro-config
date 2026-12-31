import * as p from "@clack/prompts";
import { findUpSync } from "find-up-simple";
import { getPackageInfo, resolveModule } from "local-pkg";
import path from "node:path";
import c from "picocolors";
import * as semver from "semver";

import { installSpec } from "../cli/get-solvro-config-install-tag";
import type { PackageManagerConfig } from "../constants";
import { gitRoot, projectRoot } from "./git-root";

/**
 * Git hooks run the commitlint from the repository root. An app in a workspace
 * shares its rules with it, and newer ones can make it reject every commit.
 */
export const warnOldRootCommitlint = async (manager: PackageManagerConfig) => {
  const root = path.join(gitRoot(), "package.json");
  const project = path.join(projectRoot(), "package.json");
  const lockfile = findUpSync(manager.lockfile, {
    cwd: projectRoot(),
    stopAt: gitRoot(),
  });
  if (project === root || lockfile !== path.join(gitRoot(), manager.lockfile)) {
    // not a workspace, so nothing is shared
    return;
  }

  const commitlint = await getPackageInfo("@commitlint/cli", { paths: [root] });
  const config = resolveModule("@solvro/config/commitlint", {
    paths: [project],
  }) as string | undefined;
  const rules = await getPackageInfo("@commitlint/config-conventional", {
    // pnpm shows the dependencies of @solvro/config only to that package
    paths: [root, config ?? project],
  });
  // unlike lt(), satisfies() does not throw for an invalid version
  if (
    commitlint?.version == null ||
    rules?.version == null ||
    !semver.satisfies(commitlint.version, `<${rules.version}`)
  ) {
    return;
  }

  p.log.warning(
    `Commitlint w katalogu głównym repozytorium (${c.yellow(commitlint.version)}) jest starszy niż reguły (${c.yellow(rules.version)}) z @solvro/config w tej aplikacji i może odrzucać każdy commit. Zaktualizuj w katalogu głównym ${c.cyan("@commitlint/cli@latest")} razem z ${c.cyan(installSpec)}.`,
  );
};
