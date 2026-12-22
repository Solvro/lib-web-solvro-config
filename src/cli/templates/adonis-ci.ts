import type { PackageManagerConfig } from "../../constants";
import { commitLintCi } from "./commit-lint-ci";
import { nodeSetupCi } from "./node-setup-ci";

export const adonisCi = ({
  nodeVersion,
  withCommitlint,
  manager,
  pnpmVersion,
}: {
  nodeVersion: string;
  withCommitlint: boolean;
  manager: PackageManagerConfig;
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

      - name: Install dependencies
        run: ${manager.cleanInstall}

      - name: Set up AdonisJS environment
        run: |
          cp .env.example .env
          node ace generate:key
${withCommitlint ? commitLintCi({ manager }) : ""}
      - name: Check formatting
        run: ${manager.runScript} format:check
        if: always()

      - name: Lint code
        run: ${manager.runScript} lint
        if: always()

      - name: Check types
        run: ${manager.runScript} types:check
        if: always()

      - name: Run tests
        run: ${manager.name} test
        if: always()

      - name: Build
        run: ${manager.runScript} build
        if: always()
`;
