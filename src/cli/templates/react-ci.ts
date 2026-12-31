import type { PackageManagerConfig } from "../../constants";
import { commitLintCi } from "./commit-lint-ci";
import { nextJsCi, nextJsTypesCi } from "./nextjs-ci";
import { nodeSetupCi } from "./node-setup-ci";

export const reactCi = ({
  nodeVersion,
  withCommitlint,
  withTypegen = false,
  manager,
  usingNextJs,
  pnpmVersion,
}: {
  nodeVersion: string;
  withCommitlint: boolean;
  withTypegen?: boolean;
  manager: PackageManagerConfig;
  usingNextJs: boolean;
  pnpmVersion?: string;
}) => `name: CI

on:
  push:
    branches: ["main"]
  pull_request:
  merge_group:

permissions:
  contents: read

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
${nodeSetupCi({ nodeVersion, manager, pnpmVersion })}
${usingNextJs ? nextJsCi({ manager }) : ""}
      - name: Install dependencies
        run: ${manager.cleanInstall}
${withCommitlint ? commitLintCi({ manager }) : ""}
      - name: Check formatting
        run: ${manager.runScript} format:check
        if: always()
${withTypegen ? nextJsTypesCi({ manager }) : ""}
      - name: Lint code
        run: ${manager.runScript} lint
        if: always()

      - name: Check types
        run: ${manager.runScript} types:check
        if: always()

      - name: Build
        run: ${manager.runScript} build
        if: always()
`;
